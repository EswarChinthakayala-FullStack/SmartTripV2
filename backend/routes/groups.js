const express = require('express');
const pool = require('../config/db');
const authMiddleware = require('../middleware/auth');
const crypto = require('crypto');
const axios = require('axios');

const router = express.Router();

// ══════════════════════════════════════════════════════════════════════════
//  GROUP CREATION & MANAGEMENT
// ══════════════════════════════════════════════════════════════════════════

// POST /api/group/create — Create trip group
router.post('/create', authMiddleware, async (req, res) => {
  try {
    const { trip_id, group_name } = req.body;
    if (!trip_id || !group_name) {
      return res.status(400).json({ error: 'trip_id and group_name are required.' });
    }

    // Verify user owns the trip
    const [trips] = await pool.query('SELECT * FROM trips WHERE trip_id = ? AND user_id = ?', [trip_id, req.user.user_id]);
    if (trips.length === 0) {
      return res.status(403).json({ error: 'You can only create groups for your own trips.' });
    }

    // Check if group already exists for this trip
    const [existing] = await pool.query('SELECT * FROM trip_groups WHERE trip_id = ?', [trip_id]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'A group already exists for this trip.', group: existing[0] });
    }

    const invite_code = crypto.randomBytes(4).toString('hex').toUpperCase();

    const [result] = await pool.query(
      'INSERT INTO trip_groups (trip_id, group_name, invite_code, created_by) VALUES (?, ?, ?, ?)',
      [trip_id, group_name, invite_code, req.user.user_id]
    );

    // Auto-add creator as admin
    await pool.query(
      'INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, ?)',
      [result.insertId, req.user.user_id, 'admin']
    );

    res.status(201).json({
      message: 'Group created successfully.',
      group_id: result.insertId,
      invite_code
    });
  } catch (err) {
    console.error('Group create error:', err);
    res.status(500).json({ error: 'Server error creating group.' });
  }
});


// ══════════════════════════════════════════════════════════════════════════
//  JOIN REQUESTS (Admin approval flow)
// ══════════════════════════════════════════════════════════════════════════

// POST /api/group/request-join — Submit join request via invite code
router.post('/request-join', authMiddleware, async (req, res) => {
  try {
    const { invite_code } = req.body;
    if (!invite_code) return res.status(400).json({ error: 'Invite code is required.' });

    const [groups] = await pool.query('SELECT * FROM trip_groups WHERE invite_code = ?', [invite_code.toUpperCase().trim()]);
    if (groups.length === 0) return res.status(404).json({ error: 'Invalid invite code. Please check and try again.' });

    const group = groups[0];

    // Check if already a member
    const [existingMember] = await pool.query(
      'SELECT * FROM group_members WHERE group_id = ? AND user_id = ?',
      [group.group_id, req.user.user_id]
    );
    if (existingMember.length > 0) return res.status(409).json({ error: 'You are already a member of this group.' });

    // Check if already requested
    const [existingReq] = await pool.query(
      'SELECT * FROM group_join_requests WHERE group_id = ? AND user_id = ? AND status = "pending"',
      [group.group_id, req.user.user_id]
    );
    if (existingReq.length > 0) return res.status(409).json({ error: 'You already have a pending request for this group.' });

    await pool.query(
      'INSERT INTO group_join_requests (group_id, user_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE status = "pending", updated_at = NOW()',
      [group.group_id, req.user.user_id]
    );

    res.json({ message: 'Join request sent! Waiting for admin approval.', group_name: group.group_name });
  } catch (err) {
    console.error('Request join error:', err);
    res.status(500).json({ error: 'Server error submitting join request.' });
  }
});

// GET /api/group/:group_id/requests — Get pending join requests (admin only)
router.get('/:group_id/requests', authMiddleware, async (req, res) => {
  try {
    // Verify admin
    const [adminCheck] = await pool.query(
      'SELECT * FROM group_members WHERE group_id = ? AND user_id = ? AND role = "admin"',
      [req.params.group_id, req.user.user_id]
    );
    if (adminCheck.length === 0) return res.status(403).json({ error: 'Only admins can view join requests.' });

    const [requests] = await pool.query(
      `SELECT jr.*, u.name, u.email, u.avatar_url 
       FROM group_join_requests jr 
       JOIN users u ON jr.user_id = u.user_id 
       WHERE jr.group_id = ? AND jr.status = 'pending' 
       ORDER BY jr.created_at DESC`,
      [req.params.group_id]
    );

    res.json({ requests });
  } catch (err) {
    console.error('Fetch requests error:', err);
    res.status(500).json({ error: 'Server error fetching requests.' });
  }
});

// POST /api/group/:group_id/approve/:request_id — Approve join request
router.post('/:group_id/approve/:request_id', authMiddleware, async (req, res) => {
  try {
    // Verify admin
    const [adminCheck] = await pool.query(
      'SELECT * FROM group_members WHERE group_id = ? AND user_id = ? AND role = "admin"',
      [req.params.group_id, req.user.user_id]
    );
    if (adminCheck.length === 0) return res.status(403).json({ error: 'Only admins can approve requests.' });

    const [requests] = await pool.query(
      'SELECT * FROM group_join_requests WHERE request_id = ? AND group_id = ? AND status = "pending"',
      [req.params.request_id, req.params.group_id]
    );
    if (requests.length === 0) return res.status(404).json({ error: 'Request not found or already processed.' });

    const request = requests[0];

    // Update request status
    await pool.query('UPDATE group_join_requests SET status = "approved" WHERE request_id = ?', [request.request_id]);

    // Add as group member
    await pool.query(
      'INSERT IGNORE INTO group_members (group_id, user_id, role) VALUES (?, ?, "member")',
      [req.params.group_id, request.user_id]
    );

    // Add system message in group chat
    const [userData] = await pool.query('SELECT name FROM users WHERE user_id = ?', [request.user_id]);
    const userName = userData.length > 0 ? userData[0].name : 'Someone';
    await pool.query(
      'INSERT INTO group_chat_messages (group_id, user_id, message_text, message_type) VALUES (?, ?, ?, "system")',
      [req.params.group_id, request.user_id, `${userName} joined the group! 🎉`]
    );

    res.json({ message: 'Request approved. Member added to the group.' });
  } catch (err) {
    console.error('Approve request error:', err);
    res.status(500).json({ error: 'Server error approving request.' });
  }
});

// POST /api/group/:group_id/reject/:request_id — Reject join request
router.post('/:group_id/reject/:request_id', authMiddleware, async (req, res) => {
  try {
    const [adminCheck] = await pool.query(
      'SELECT * FROM group_members WHERE group_id = ? AND user_id = ? AND role = "admin"',
      [req.params.group_id, req.user.user_id]
    );
    if (adminCheck.length === 0) return res.status(403).json({ error: 'Only admins can reject requests.' });

    await pool.query(
      'UPDATE group_join_requests SET status = "rejected" WHERE request_id = ? AND group_id = ?',
      [req.params.request_id, req.params.group_id]
    );

    res.json({ message: 'Request rejected.' });
  } catch (err) {
    console.error('Reject request error:', err);
    res.status(500).json({ error: 'Server error rejecting request.' });
  }
});


// ══════════════════════════════════════════════════════════════════════════
//  GET GROUP INFO
// ══════════════════════════════════════════════════════════════════════════

// GET /api/group/my-groups — All groups current user belongs to
router.get('/my-groups', authMiddleware, async (req, res) => {
  try {
    const [groups] = await pool.query(
      `SELECT tg.*, gm.role, t.destination, t.start_date, t.end_date, t.cover_image,
              (SELECT COUNT(*) FROM group_members WHERE group_id = tg.group_id) as member_count
       FROM group_members gm
       JOIN trip_groups tg ON gm.group_id = tg.group_id
       JOIN trips t ON tg.trip_id = t.trip_id
       WHERE gm.user_id = ?
       ORDER BY tg.created_at DESC`,
      [req.user.user_id]
    );
    res.json({ groups });
  } catch (err) {
    console.error('My groups error:', err);
    res.status(500).json({ error: 'Server error fetching groups.' });
  }
});

// GET /api/group/trip/:trip_id — Get group info & members for a trip
router.get('/trip/:trip_id', authMiddleware, async (req, res) => {
  try {
    const [groups] = await pool.query('SELECT * FROM trip_groups WHERE trip_id = ?', [req.params.trip_id]);

    if (groups.length === 0) {
      return res.json({ group: null, members: [], isAdmin: false });
    }

    const group = groups[0];

    const [members] = await pool.query(
      `SELECT gm.*, u.name, u.email, u.avatar_url 
       FROM group_members gm 
       JOIN users u ON gm.user_id = u.user_id 
       WHERE gm.group_id = ? 
       ORDER BY gm.role DESC, gm.joined_at ASC`,
      [group.group_id]
    );

    const isAdmin = members.some(m => m.user_id === req.user.user_id && m.role === 'admin');
    const isMember = members.some(m => m.user_id === req.user.user_id);

    // Count pending requests for admin
    let pendingCount = 0;
    if (isAdmin) {
      const [pending] = await pool.query(
        'SELECT COUNT(*) as count FROM group_join_requests WHERE group_id = ? AND status = "pending"',
        [group.group_id]
      );
      pendingCount = pending[0].count;
    }

    res.json({ group, members, isAdmin, isMember, pendingCount });
  } catch (err) {
    console.error('Group fetch error:', err);
    res.status(500).json({ error: 'Server error fetching group.' });
  }
});


// ══════════════════════════════════════════════════════════════════════════
//  GROUP CHAT
// ══════════════════════════════════════════════════════════════════════════

// POST /api/group/:group_id/chat — Send a chat message
router.post('/:group_id/chat', authMiddleware, async (req, res) => {
  try {
    const { message, message_type } = req.body;
    if (!message) return res.status(400).json({ error: 'Message is required.' });

    // Verify membership
    const [memberCheck] = await pool.query(
      'SELECT * FROM group_members WHERE group_id = ? AND user_id = ?',
      [req.params.group_id, req.user.user_id]
    );
    if (memberCheck.length === 0) return res.status(403).json({ error: 'You are not a member of this group.' });

    const [result] = await pool.query(
      'INSERT INTO group_chat_messages (group_id, user_id, message_text, message_type) VALUES (?, ?, ?, ?)',
      [req.params.group_id, req.user.user_id, message, message_type || 'text']
    );

    res.json({ message_id: result.insertId, success: true });
  } catch (err) {
    console.error('Group chat error:', err);
    res.status(500).json({ error: 'Server error sending message.' });
  }
});

// GET /api/group/:group_id/chat — Get chat history
router.get('/:group_id/chat', authMiddleware, async (req, res) => {
  try {
    const [memberCheck] = await pool.query(
      'SELECT * FROM group_members WHERE group_id = ? AND user_id = ?',
      [req.params.group_id, req.user.user_id]
    );
    if (memberCheck.length === 0) return res.status(403).json({ error: 'You are not a member of this group.' });

    const limit = parseInt(req.query.limit) || 100;
    const [messages] = await pool.query(
      `SELECT gcm.*, u.name, u.email, u.avatar_url
       FROM group_chat_messages gcm
       JOIN users u ON gcm.user_id = u.user_id
       WHERE gcm.group_id = ?
       ORDER BY gcm.created_at ASC
       LIMIT ?`,
      [req.params.group_id, limit]
    );

    res.json({ messages });
  } catch (err) {
    console.error('Group chat fetch error:', err);
    res.status(500).json({ error: 'Server error fetching chat.' });
  }
});


// ══════════════════════════════════════════════════════════════════════════
//  EXPENSE SPLITTING
// ══════════════════════════════════════════════════════════════════════════

// POST /api/group/:group_id/split — Add an expense to split
router.post('/:group_id/split', authMiddleware, async (req, res) => {
  try {
    const { description, amount, category } = req.body;
    if (!description || !amount) return res.status(400).json({ error: 'Description and amount are required.' });

    // Verify membership
    const [memberCheck] = await pool.query(
      'SELECT * FROM group_members WHERE group_id = ? AND user_id = ?',
      [req.params.group_id, req.user.user_id]
    );
    if (memberCheck.length === 0) return res.status(403).json({ error: 'Not a member.' });

    // Get all members
    const [members] = await pool.query(
      'SELECT user_id FROM group_members WHERE group_id = ?',
      [req.params.group_id]
    );

    // Create the expense
    const [result] = await pool.query(
      'INSERT INTO group_expenses (group_id, paid_by, description, amount, category) VALUES (?, ?, ?, ?, ?)',
      [req.params.group_id, req.user.user_id, description, amount, category || 'General']
    );

    // Create equal splits for all members
    const splitAmount = parseFloat(amount) / members.length;
    for (const member of members) {
      await pool.query(
        'INSERT INTO group_expense_splits (expense_id, user_id, amount, is_paid) VALUES (?, ?, ?, ?)',
        [result.insertId, member.user_id, splitAmount.toFixed(2), member.user_id === req.user.user_id ? 1 : 0]
      );
    }

    // Add system message in group chat
    const [userData] = await pool.query('SELECT name FROM users WHERE user_id = ?', [req.user.user_id]);
    const userName = userData.length > 0 ? userData[0].name : 'Someone';
    await pool.query(
      'INSERT INTO group_chat_messages (group_id, user_id, message_text, message_type) VALUES (?, ?, ?, "system")',
      [req.params.group_id, req.user.user_id, `💰 ${userName} added expense: ${description} — ₹${parseFloat(amount).toFixed(2)} (split ₹${splitAmount.toFixed(2)}/person)`]
    );

    res.json({ expense_id: result.insertId, split_per_person: splitAmount.toFixed(2) });
  } catch (err) {
    console.error('Split expense error:', err);
    res.status(500).json({ error: 'Server error adding expense.' });
  }
});

// GET /api/group/:group_id/split-overview — Detailed split overview
router.get('/:group_id/split-overview', authMiddleware, async (req, res) => {
  try {
    // Get all expenses
    const [expenses] = await pool.query(
      `SELECT ge.*, u.name as paid_by_name
       FROM group_expenses ge
       JOIN users u ON ge.paid_by = u.user_id
       WHERE ge.group_id = ?
       ORDER BY ge.created_at DESC`,
      [req.params.group_id]
    );

    // Get all splits with user info
    const [splits] = await pool.query(
      `SELECT ges.*, u.name as user_name, ge.description, ge.paid_by
       FROM group_expense_splits ges
       JOIN group_expenses ge ON ges.expense_id = ge.expense_id
       JOIN users u ON ges.user_id = u.user_id
       WHERE ge.group_id = ?`,
      [req.params.group_id]
    );

    // Get members
    const [members] = await pool.query(
      `SELECT gm.user_id, u.name, u.email, u.avatar_url, gm.role
       FROM group_members gm
       JOIN users u ON gm.user_id = u.user_id
       WHERE gm.group_id = ?`,
      [req.params.group_id]
    );

    // Calculate per-member summary (Outstanding Balance for Settlement)
    const memberSummary = members.map(m => {
      // 1. Total spending throughout the trip (Constant)
      const totalPaidAcrossTrip = expenses
        .filter(e => e.paid_by === m.user_id)
        .reduce((sum, e) => sum + parseFloat(e.amount), 0);

      // 2. Shares others owe ME which are STILL UNPAID
      const othersOweMeUnpaid = splits
        .filter(s => s.paid_by === m.user_id && s.user_id !== m.user_id && !s.is_paid)
        .reduce((sum, s) => sum + parseFloat(s.amount), 0);

      // 3. Shares I owe OTHERS which are STILL UNPAID
      const iOweOthersUnpaid = splits
        .filter(s => s.user_id === m.user_id && s.paid_by !== m.user_id && !s.is_paid)
        .reduce((sum, s) => sum + parseFloat(s.amount), 0);

      const totalOwedTotal = splits
        .filter(s => s.user_id === m.user_id)
        .reduce((sum, s) => sum + parseFloat(s.amount), 0);

      return {
        user_id: m.user_id,
        name: m.name,
        avatar_url: m.avatar_url,
        total_paid: totalPaidAcrossTrip,
        total_owed: totalOwedTotal,
        // The net_balance for SETTLEMENT logic must be the difference of unpaid debts
        net_balance: othersOweMeUnpaid - iOweOthersUnpaid 
      };
    });

    // --- DEBT SIMPLIFICATION ALGORITHM (Minimizing Transactions) ---
    // Professional approach to "Who owes whom"
    const debtors = memberSummary.filter(m => m.net_balance < -0.01).sort((a, b) => a.net_balance - b.net_balance);
    const creditors = memberSummary.filter(m => m.net_balance > 0.01).sort((a, b) => b.net_balance - a.net_balance);
    
    const suggestedSettle = [];
    const dPool = JSON.parse(JSON.stringify(debtors));
    const cPool = JSON.parse(JSON.stringify(creditors));

    let dIdx = 0, cIdx = 0;
    while (dIdx < dPool.length && cIdx < cPool.length) {
      const d = dPool[dIdx];
      const c = cPool[cIdx];
      const amount = Math.min(Math.abs(d.net_balance), c.net_balance);
      
      if (amount > 0.01) {
        suggestedSettle.push({
          from_id: d.user_id,
          from_name: d.name,
          to_id: c.user_id,
          to_name: c.name,
          amount: parseFloat(amount.toFixed(2))
        });
      }

      d.net_balance += amount;
      c.net_balance -= amount;

      if (Math.abs(d.net_balance) < 0.01) dIdx++;
      if (Math.abs(c.net_balance) < 0.01) cIdx++;
    }

    const totalExpenses = expenses.reduce((sum, e) => sum + parseFloat(e.amount), 0);

    res.json({
      expenses,
      splits,
      members: memberSummary,
      suggested_settlements: suggestedSettle,
      total_expenses: totalExpenses,
      per_person: members.length > 0 ? (totalExpenses / members.length).toFixed(2) : 0
    });
  } catch (err) {
    console.error('Split overview error:', err);
    res.status(500).json({ error: 'Server error fetching split overview.' });
  }
});

// PATCH /api/group/:group_id/split/:split_id/paid — Mark a split as paid
router.patch('/:group_id/split/:split_id/paid', authMiddleware, async (req, res) => {
  try {
    await pool.query(
      'UPDATE group_expense_splits SET is_paid = 1, paid_at = NOW() WHERE split_id = ?',
      [req.params.split_id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('Mark paid error:', err);
    res.status(500).json({ error: 'Server error marking as paid.' });
  }
});

// POST /api/group/:group_id/settle-up — Bulk settle debts between two users
router.post('/:group_id/settle-up', authMiddleware, async (req, res) => {
  try {
    const { from_user_id, to_user_id } = req.body;
    const groupId = req.params.group_id;

    // Mark all unpaid splits of from_user_id for expenses paid by to_user_id as paid
    await pool.query(
      `UPDATE group_expense_splits ges
       JOIN group_expenses ge ON ges.expense_id = ge.expense_id
       SET ges.is_paid = 1, ges.paid_at = NOW()
       WHERE ge.group_id = ? AND ges.user_id = ? AND ge.paid_by = ? AND ges.is_paid = 0`,
      [groupId, from_user_id, to_user_id]
    );

    // Create a system message
    const [fromUser] = await pool.query('SELECT name FROM users WHERE user_id = ?', [from_user_id]);
    const [toUser] = await pool.query('SELECT name FROM users WHERE user_id = ?', [to_user_id]);
    
    await pool.query(
      'INSERT INTO group_chat_messages (group_id, user_id, message_text, message_type) VALUES (?, ?, ?, "system")',
      [groupId, req.user.user_id, `🤝 ${fromUser[0].name} settled debts with ${toUser[0].name}!`]
    );

    res.json({ success: true });
  } catch (err) {
    console.error('Settle up error:', err);
    res.status(500).json({ error: 'Server error settling up.' });
  }
});

// DELETE /api/group/:group_id/split/:expense_id — Delete an expense
router.delete('/:group_id/split/:expense_id', authMiddleware, async (req, res) => {
  try {
    // Splits are deleted via CASCADE
    await pool.query('DELETE FROM group_expenses WHERE expense_id = ? AND group_id = ?', [
      req.params.expense_id, req.params.group_id
    ]);
    res.json({ success: true });
  } catch (err) {
    console.error('Delete expense error:', err);
    res.status(500).json({ error: 'Server error deleting expense.' });
  }
});


// ══════════════════════════════════════════════════════════════════════════
//  ACTIVITY VOTING (existing, kept)
// ══════════════════════════════════════════════════════════════════════════

router.post('/:group_id/vote', authMiddleware, async (req, res) => {
  try {
    const { activity_name, vote } = req.body;
    const group_id = req.params.group_id;
    if (!activity_name || !vote) return res.status(400).json({ error: 'activity_name and vote (up/down) are required.' });

    const [existing] = await pool.query(
      'SELECT * FROM activity_votes WHERE group_id = ? AND user_id = ? AND activity_name = ?',
      [group_id, req.user.user_id, activity_name]
    );

    if (existing.length > 0) {
      await pool.query('UPDATE activity_votes SET vote = ? WHERE vote_id = ?', [vote, existing[0].vote_id]);
    } else {
      await pool.query(
        'INSERT INTO activity_votes (group_id, user_id, activity_name, vote) VALUES (?, ?, ?, ?)',
        [group_id, req.user.user_id, activity_name, vote]
      );
    }
    res.json({ message: 'Vote recorded.' });
  } catch (err) {
    console.error('Vote error:', err);
    res.status(500).json({ error: 'Server error recording vote.' });
  }
});

router.get('/:group_id/votes', authMiddleware, async (req, res) => {
  try {
    const [votes] = await pool.query(
      `SELECT activity_name, 
              SUM(CASE WHEN vote = 'up' THEN 1 ELSE 0 END) as upvotes,
              SUM(CASE WHEN vote = 'down' THEN 1 ELSE 0 END) as downvotes,
              COUNT(*) as total_votes
       FROM activity_votes WHERE group_id = ? 
       GROUP BY activity_name 
       ORDER BY upvotes DESC`,
      [req.params.group_id]
    );
    res.json({ votes });
  } catch (err) {
    console.error('Votes fetch error:', err);
    res.status(500).json({ error: 'Server error fetching votes.' });
  }
});


// ══════════════════════════════════════════════════════════════════════════
//  LEAVE GROUP
// ══════════════════════════════════════════════════════════════════════════

router.delete('/:group_id/leave', authMiddleware, async (req, res) => {
  try {
    await pool.query(
      'DELETE FROM group_members WHERE group_id = ? AND user_id = ?',
      [req.params.group_id, req.user.user_id]
    );
    res.json({ message: 'Left the group.' });
  } catch (err) {
    console.error('Group leave error:', err);
    res.status(500).json({ error: 'Server error leaving group.' });
  }
});

// ══════════════════════════════════════════════════════════════════════════
//  REMOVE MEMBER (admin only)
// ══════════════════════════════════════════════════════════════════════════

router.delete('/:group_id/member/:user_id', authMiddleware, async (req, res) => {
  try {
    const [adminCheck] = await pool.query(
      'SELECT * FROM group_members WHERE group_id = ? AND user_id = ? AND role = "admin"',
      [req.params.group_id, req.user.user_id]
    );
    if (adminCheck.length === 0) return res.status(403).json({ error: 'Only admins can remove members.' });

    await pool.query(
      'DELETE FROM group_members WHERE group_id = ? AND user_id = ?',
      [req.params.group_id, req.params.user_id]
    );
    res.json({ message: 'Member removed.' });
  } catch (err) {
    console.error('Remove member error:', err);
    res.status(500).json({ error: 'Server error removing member.' });
  }
});


// ══════════════════════════════════════════════════════════════════════════
//  AI ASSISTANT (Group Context)
// ══════════════════════════════════════════════════════════════════════════

// POST /api/group/:group_id/ai-assist — Real AI interaction
router.post('/:group_id/ai-assist', authMiddleware, async (req, res) => {
  try {
    const { prompt, context_type } = req.body;
    const groupId = req.params.group_id;

    // 1. Gather rich context for the AI
    const [group] = await pool.query('SELECT group_name FROM trip_groups WHERE group_id = ?', [groupId]);
    const [members] = await pool.query('SELECT u.name FROM group_members gm JOIN users u ON gm.user_id = u.user_id WHERE gm.group_id = ?', [groupId]);
    const [expenses] = await pool.query('SELECT amount, description, category, u.name as paid_by FROM group_expenses ge JOIN users u ON ge.paid_by = u.user_id WHERE ge.group_id = ?', [groupId]);
    const [votes] = await pool.query('SELECT activity_name, SUM(CASE WHEN vote = "up" THEN 1 ELSE 0 END) as upvotes, SUM(CASE WHEN vote = "down" THEN 1 ELSE 0 END) as downvotes FROM activity_votes WHERE group_id = ? GROUP BY activity_name', [groupId]);

    const contextSummary = `
      Group Name: ${group[0]?.group_name}
      Members: ${members.map(m => m.name).join(', ')}
      Recent Expenses: ${expenses.map(e => `₹${e.amount} for ${e.description} (Paid by ${e.paid_by})`).slice(0, 5).join('; ')}
      Total Expenses: ₹${expenses.reduce((s, e) => s + parseFloat(e.amount), 0).toFixed(0)}
      Top Activities: ${votes.sort((a,b) => b.upvotes - a.upvotes).map(v => `${v.activity_name} (${v.upvotes} up)`).slice(0,3).join(', ')}
    `;

    const fullAiPrompt = `
    Context: Group trip to ${group[0]?.group_name}. ${contextSummary}
    
    Current Task: ${prompt} (Category: ${context_type})
    
    As the group concierge, provide 3-4 professional and helpful sentences of advice. Start your response directly with the advice. Do NOT repeat this prompt or use greeting fluff like "Absolutely".
    `;

    let aiResponseText = "";
    try {
      // Call the specialized group concierge endpoint
      const aiSvcRes = await axios.post(`${process.env.AI_SERVICE_URL}/group_concierge`, {
        user_question: fullAiPrompt,
        location: group[0]?.group_name || "General",
        history: []
      }, { timeout: 300000 }); // Increased timeout for model generation
      
      aiResponseText = aiSvcRes.data.response;
    } catch (aiErr) {
      console.error('AI Service call failed, using fallback:', aiErr.message);
      // Fallback if AI service is down
      if (context_type === 'settle') {
        aiResponseText = `Based on your expenses, I recommend checking the "Suggested Settlements" list. We've spent ₹${expenses.reduce((s, e) => s + parseFloat(e.amount), 0).toFixed(0)} so far. ${members[0]?.name} is currently a top contributor.`;
      } else {
        aiResponseText = `I'm analyzing your group activity! It looks like ${group[0]?.group_name || 'the group'} is enjoying the trip. Try checking the Voting tab to see forming consensus on activities!`;
      }
    }

    // 2. Post the result to group chat
    await pool.query(
      'INSERT INTO group_chat_messages (group_id, user_id, message_text, message_type) VALUES (?, ?, ?, "ai")',
      [groupId, req.user.user_id, aiResponseText] 
    );

    res.json({ response: aiResponseText });
  } catch (err) {
    console.error('AI Assist error:', err);
    res.status(500).json({ error: 'AI service unavailable.' });
  }
});


module.exports = router;
