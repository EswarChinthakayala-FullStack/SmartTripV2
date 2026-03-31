import React from 'react';
import { Link } from 'react-router-dom';
import { Globe, Heart } from 'lucide-react';
import Logo from './Logo';

const Footer = () => {
    const currentYear = new Date().getFullYear();

    return (
        <footer className="w-full bg-white dark:bg-[#1c1b18] border-t border-black/[0.06] dark:border-white/[0.05] py-12">
            <div className="max-w-screen-xl mx-auto px-4 md:px-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
                    {/* Brand */}
                    <div className="space-y-4 max-w-sm">
                        <Link to="/" className="flex items-center gap-2">
                            <Logo size={24} />
                            <span className="text-[17px] font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
                                SmartTrip<span className="text-[#d97757]">AI</span>
                            </span>
                        </Link>
                        <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed">
                            Crafting intelligent travel experiences with state-of-the-art AI orchestration and real-time monitoring.
                        </p>
                    </div>

                    {/* Links */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-10 md:gap-16">
                        <div className="space-y-4">
                            <h4 className="text-[11px] font-bold text-[#1a1816] dark:text-[#f0ede6] uppercase tracking-widest">Platform</h4>
                            <ul className="space-y-2.5">
                                {['Dashboard', 'Planner', 'Explore'].map((item) => (
                                    <li key={item}>
                                        <Link to={`/${item.toLowerCase()}`} className="text-[13px] text-[#7c7269] dark:text-[#8a8278] hover:text-[#d97757] transition-colors">{item}</Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div className="space-y-4">
                            <h4 className="text-[11px] font-bold text-[#1a1816] dark:text-[#f0ede6] uppercase tracking-widest">Security</h4>
                            <ul className="space-y-2.5">
                                <li>
                                    <Link to="/safety" className="text-[13px] text-[#7c7269] dark:text-[#8a8278] hover:text-[#d97757] transition-colors">Safety Hub</Link>
                                </li>
                                <li>
                                    <Link to="/privacy" className="text-[13px] text-[#7c7269] dark:text-[#8a8278] hover:text-[#d97757] transition-colors">Privacy Policy</Link>
                                </li>
                                <li>
                                    <Link to="/terms" className="text-[13px] text-[#7c7269] dark:text-[#8a8278] hover:text-[#d97757] transition-colors">Terms of Service</Link>
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>

              
            </div>
        </footer>
    );
};

export default Footer;
