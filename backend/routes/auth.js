const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const authMiddleware = require('../middleware/auth');
const { generateOTP, sendOTPEmail } = require('../utils/mailer');

const router = express.Router();

// ══════════════════════════════════════════════════════════════════════════
//  OTP-BASED REGISTRATION FLOW
// ══════════════════════════════════════════════════════════════════════════

// STEP 1: POST /api/auth/send-otp  —  Send OTP to email before registration
router.post('/send-otp', async (req, res) => {
  try {
    const { email, name } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required.' });

    // 1. Username (name) should not contain numbers
    if (name && /\d/.test(name)) {
      return res.status(400).json({ error: 'Full name should not contain numbers.' });
    }

    // 2. Email must have @gmail.com
    if (!email.toLowerCase().endsWith('@gmail.com')) {
      return res.status(400).json({ error: 'Only @gmail.com email addresses are allowed.' });
    }

    // Check if email already registered
    const [existing] = await pool.query('SELECT user_id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'This email is already registered. Please sign in.' });
    }

    // Generate OTP
    const otpCode = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Invalidate previous OTPs for this email
    await pool.query('DELETE FROM otp_codes WHERE email = ? AND purpose = ?', [email, 'registration']);

    // Store OTP
    await pool.query(
      'INSERT INTO otp_codes (email, otp_code, purpose, expires_at) VALUES (?, ?, ?, ?)',
      [email, otpCode, 'registration', expiresAt]
    );

    // Send email
    const result = await sendOTPEmail(email, otpCode, name || 'Traveler');
    if (!result.success) {
      return res.status(500).json({ error: 'Failed to send OTP email. Please try again.' });
    }

    res.json({ message: 'OTP sent to your email.', email });
  } catch (err) {
    console.error('Send OTP error:', err);
    res.status(500).json({ error: 'Server error sending OTP.' });
  }
});

// STEP 2: POST /api/auth/verify-otp  —  Verify OTP code
router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) return res.status(400).json({ error: 'Email and OTP are required.' });

    const [rows] = await pool.query(
      'SELECT * FROM otp_codes WHERE email = ? AND otp_code = ? AND purpose = ? AND verified = FALSE AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1',
      [email, otp, 'registration']
    );

    if (rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired OTP. Please request a new one.' });
    }

    // Mark as verified
    await pool.query('UPDATE otp_codes SET verified = TRUE WHERE id = ?', [rows[0].id]);

    res.json({ message: 'OTP verified successfully.', verified: true });
  } catch (err) {
    console.error('Verify OTP error:', err);
    res.status(500).json({ error: 'Server error verifying OTP.' });
  }
});

// STEP 3: POST /api/auth/register  —  Complete registration (with OTP verification check)
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, preferences, otp_verified } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    // 3. Password: One cap, one small, special, and numbers
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>]).{8,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long and include: one uppercase, one lowercase, one number, and one special character.' });
    }

    // Check existing user
    const [existing] = await pool.query('SELECT user_id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'Email already registered.' });
    }

    // Verify OTP was validated (check the otp_codes table)
    if (otp_verified) {
      const [verifiedOtp] = await pool.query(
        'SELECT id FROM otp_codes WHERE email = ? AND purpose = ? AND verified = TRUE ORDER BY created_at DESC LIMIT 1',
        [email, 'registration']
      );
      if (verifiedOtp.length === 0) {
        return res.status(400).json({ error: 'Email not verified. Please complete OTP verification first.' });
      }
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const [result] = await pool.query(
      'INSERT INTO users (name, email, password, preferences, email_verified) VALUES (?, ?, ?, ?, ?)',
      [name, email, hashedPassword, JSON.stringify(preferences || {}), otp_verified ? true : false]
    );

    // Cleanup OTP records
    await pool.query('DELETE FROM otp_codes WHERE email = ?', [email]);

    const token = jwt.sign(
      { user_id: result.insertId, email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'User registered successfully.',
      token,
      user: { user_id: result.insertId, name, email, email_verified: otp_verified || false }
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Server error during registration.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    // Email must have @gmail.com
    if (!email.toLowerCase().endsWith('@gmail.com')) {
      return res.status(400).json({ error: 'Only @gmail.com email addresses are allowed.' });
    }

    const [users] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = users[0];
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (!user.email_verified) {
      // Send OTP for verification
      const otpCode = generateOTP();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

      await pool.query('DELETE FROM otp_codes WHERE email = ? AND purpose = ?', [email, 'login']);
      await pool.query(
        'INSERT INTO otp_codes (email, otp_code, purpose, expires_at) VALUES (?, ?, ?, ?)',
        [email, otpCode, 'login', expiresAt]
      );
      
      await sendOTPEmail(email, otpCode, user.name);

      return res.json({
        otp_required: true,
        email: user.email,
        message: 'Email verification required. OTP sent to your email.'
      });
    }

    const token = jwt.sign(
      { user_id: user.user_id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Login successful.',
      token,
      user: { user_id: user.user_id, name: user.name, email: user.email, email_verified: true }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error during login.' });
  }
});

// Verification for Login-trigger (for those not verified)
router.post('/verify-login', async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) return res.status(400).json({ error: 'Email and OTP are required.' });

    const [rows] = await pool.query(
      'SELECT * FROM otp_codes WHERE email = ? AND otp_code = ? AND purpose = ? AND verified = FALSE AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1',
      [email, otp, 'login']
    );

    if (rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired OTP.' });
    }

    // Mark user as verified
    await pool.query('UPDATE users SET email_verified = TRUE WHERE email = ?', [email]);
    
    // Mark OTP as verified
    await pool.query('UPDATE otp_codes SET verified = TRUE WHERE id = ?', [rows[0].id]);

    const [users] = await pool.query('SELECT user_id, name, email FROM users WHERE email = ?', [email]);
    const user = users[0];

    const token = jwt.sign(
      { user_id: user.user_id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Email verified and login successful.',
      token,
      user: { user_id: user.user_id, name: user.name, email: user.email, email_verified: true }
    });
  } catch (err) {
    console.error('Verify login error:', err);
    res.status(500).json({ error: 'Server error verifying login OTP.' });
  }
});


// GET /api/auth/profile
router.get('/profile', authMiddleware, async (req, res) => {
  try {
    const [users] = await pool.query(
      'SELECT user_id, name, email, preferences, email_verified, created_at FROM users WHERE user_id = ?',
      [req.user.user_id]
    );

    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    res.json({ user: users[0] });
  } catch (err) {
    console.error('Profile error:', err);
    res.status(500).json({ error: 'Server error fetching profile.' });
  }
});

// PUT /api/auth/profile
router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const { name, bio } = req.body;
    
    const [users] = await pool.query('SELECT preferences FROM users WHERE user_id = ?', [req.user.user_id]);
    if (users.length === 0) return res.status(404).json({ error: 'User not found.' });
    
    let preferences = {};
    try {
      if (typeof users[0].preferences === 'string') {
        preferences = JSON.parse(users[0].preferences);
      } else if (users[0].preferences) {
        preferences = users[0].preferences;
      }
    } catch (e) {}
    
    preferences.bio = bio || preferences.bio;

    await pool.query(
      'UPDATE users SET name = COALESCE(?, name), preferences = ? WHERE user_id = ?',
      [name, JSON.stringify(preferences), req.user.user_id]
    );

    res.json({ message: 'Profile updated successfully.' });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Server error updating profile.' });
  }
});

// POST /api/auth/resend-otp  —  Resend OTP (for registration + password reset)
router.post('/resend-otp', async (req, res) => {
  try {
    const { email, name, purpose } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required.' });

    const otpPurpose = purpose || 'registration';
    const otpCode = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await pool.query('DELETE FROM otp_codes WHERE email = ? AND purpose = ?', [email, otpPurpose]);
    await pool.query(
      'INSERT INTO otp_codes (email, otp_code, purpose, expires_at) VALUES (?, ?, ?, ?)',
      [email, otpCode, otpPurpose, expiresAt]
    );

    const result = await sendOTPEmail(email, otpCode, name || 'Traveler');
    if (!result.success) {
      return res.status(500).json({ error: 'Failed to resend OTP.' });
    }

    res.json({ message: 'New OTP sent to your email.' });
  } catch (err) {
    console.error('Resend OTP error:', err);
    res.status(500).json({ error: 'Server error resending OTP.' });
  }
});

// ══════════════════════════════════════════════════════════════════════════
//  FORGOT PASSWORD FLOW
// ══════════════════════════════════════════════════════════════════════════

// STEP 1: Initiate reset → Send OTP
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required.' });

    // Check if user exists
    const [user] = await pool.query('SELECT name FROM users WHERE email = ?', [email]);
    if (user.length === 0) {
      // For security, don't reveal if user exists. Just say "If email exists, OTP sent."
      // But in this specific app, we might want to be more direct.
      return res.status(404).json({ error: 'No account found with this email.' });
    }

    const otpCode = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 mins

    // Clear previous password reset OTPs
    await pool.query('DELETE FROM otp_codes WHERE email = ? AND purpose = ?', [email, 'password_reset']);

    // Store new OTP
    await pool.query(
      'INSERT INTO otp_codes (email, otp_code, purpose, expires_at) VALUES (?, ?, ?, ?)',
      [email, otpCode, 'password_reset', expiresAt]
    );

    // Send email
    const result = await sendOTPEmail(email, otpCode, user[0].name);
    if (!result.success) return res.status(500).json({ error: 'Failed to send reset email.' });

    res.json({ message: 'Password reset OTP sent to your email.' });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Server error initiating password reset.' });
  }
});

// STEP 2: Verify reset OTP
router.post('/verify-password-reset', async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) return res.status(400).json({ error: 'Email and OTP are required.' });

    const [rows] = await pool.query(
      'SELECT * FROM otp_codes WHERE email = ? AND otp_code = ? AND purpose = ? AND verified = FALSE AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1',
      [email, otp, 'password_reset']
    );

    if (rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired OTP.' });
    }

    // Mark as verified
    await pool.query('UPDATE otp_codes SET verified = TRUE WHERE id = ?', [rows[0].id]);

    res.json({ message: 'OTP verified. You can now reset your password.', verified: true });
  } catch (err) {
    console.error('Verify reset OTP error:', err);
    res.status(500).json({ error: 'Server error verifying reset OTP.' });
  }
});

// STEP 3: Complete reset → New Password
router.post('/reset-password', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and new password are required.' });

    // 3. Password Check for reset
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>]).{8,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long and include: one uppercase, one lowercase, one number, and one special character.' });
    }

    // Ensure OTP was verified first
    const [verified] = await pool.query(
      'SELECT id FROM otp_codes WHERE email = ? AND purpose = ? AND verified = TRUE ORDER BY created_at DESC LIMIT 1',
      [email, 'password_reset']
    );

    if (verified.length === 0) {
      return res.status(400).json({ error: 'Unauthorized reset request. Please verify OTP first.' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    // Update password
    await pool.query('UPDATE users SET password = ? WHERE email = ?', [hashedPassword, email]);

    // Cleanup OTPs for this user
    await pool.query('DELETE FROM otp_codes WHERE email = ?', [email]);

    res.json({ message: 'Password reset successfully. You can now log in.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Server error resetting password.' });
  }
});

module.exports = router;
