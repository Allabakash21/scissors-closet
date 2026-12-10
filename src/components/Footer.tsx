import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Mail,
  MapPin,
  Phone,
  Scissors,
  Send,
  X,
} from 'lucide-react';
import { useStore } from '../context/useStore';

const CURRENT_YEAR = new Date().getFullYear();

export const Footer: React.FC = () => {
  const { subscribeNewsletter, submitContactMessage } = useStore();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [submittingNews, setSubmittingNews] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [policyModal, setPolicyModal] = useState<'shipping' | 'privacy' | 'terms' | null>(null);
  const [contactForm, setContactForm] = useState({ name: '', email: '', subject: '', message: '' });

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubmittingNews(true);
    const ok = await subscribeNewsletter(newsletterEmail);
    if (ok) setNewsletterEmail('');
    setSubmittingNews(false);
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await submitContactMessage(contactForm);
    if (ok) {
      setContactForm({ name: '', email: '', subject: '', message: '' });
      setContactOpen(false);
    }
  };

  return (
    <footer className="bg-[#08080A] border-t border-white/10 pt-14 pb-10 px-4 sm:px-6 lg:px-8 mt-16">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-white/10">
        {/* Brand */}
        <div>
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-8 h-8 rounded-lg bg-[#C5A059] flex items-center justify-center text-[#0B0B0D] shrink-0">
              <Scissors className="w-4 h-4 -rotate-45 stroke-[2.2]" />
            </div>
            <span className="font-serif text-2xl font-bold text-[#F8F6F2]">
              scissors<span className="text-[#C5A059]">.</span>closet
            </span>
          </div>
          <p className="text-xs text-neutral-400 leading-relaxed mb-5">
            Contemporary luxury menswear and horological accessories crafted for discerning gentlemen across India.
          </p>
          <div className="flex items-center gap-3 text-neutral-400">
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram"
              className="p-2 rounded-full bg-white/5 hover:text-[#C5A059] transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current stroke-2">
                <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
              </svg>
            </a>
            <a
              href="https://x.com"
              target="_blank"
              rel="noreferrer"
              aria-label="X / Twitter"
              className="p-2 rounded-full bg-white/5 hover:text-[#C5A059] transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current stroke-2">
                <path d="M4 4l16 16M20 4L4 20" />
              </svg>
            </a>
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noreferrer"
              aria-label="Facebook"
              className="p-2 rounded-full bg-white/5 hover:text-[#C5A059] transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current stroke-2">
                <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
              </svg>
            </a>
          </div>
        </div>

        {/* Collections */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-widest text-[#F8F6F2] mb-4">
            Departments
          </h4>
          <ul className="space-y-2.5 text-xs text-neutral-400">
            {['Jackets', 'Shirts', 'Trousers', 'Ethnic wear', 'Watches', 'Bags'].map((c) => (
              <li key={c}>
                <Link
                  to={`/shop?category=${encodeURIComponent(c)}`}
                  className="hover:text-[#C5A059] transition-colors"
                >
                  {c}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Client Concierge */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-widest text-[#F8F6F2] mb-4">
            Client Concierge
          </h4>
          <ul className="space-y-2.5 text-xs text-neutral-400">
            <li>
              <a
                href="mailto:scissorscloset496@gmail.com"
                className="flex items-center gap-2 hover:text-[#C5A059] transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
                <span>scissorscloset496@gmail.com</span>
              </a>
            </li>
            <li>
              <a
                href="tel:8096752006"
                className="flex items-center gap-2 hover:text-[#C5A059] transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
                <span>8096752006</span>
              </a>
            </li>
            <li className="flex items-start gap-2">
              <MapPin className="w-3.5 h-3.5 text-[#C5A059] shrink-0 mt-0.5" />
              <span>Chowdeswari Colony, Hindupur - 515201</span>
            </li>
            <li className="pt-2">
              <button
                onClick={() => setContactOpen(true)}
                className="px-4 py-2 rounded-lg bg-white/5 hover:bg-[#C5A059] hover:text-[#0B0B0D] border border-white/10 text-xs font-medium transition-colors"
              >
                Message Concierge
              </button>
            </li>
          </ul>
        </div>

        {/* Newsletter */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-widest text-[#F8F6F2] mb-4">
            Private Trunk Shows
          </h4>
          <p className="text-xs text-neutral-400 mb-3">
            Receive early invitations to seasonal drops and bespoke tailoring appointments.
          </p>
          <form onSubmit={handleNewsletter} className="flex gap-2">
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email"
              className="flex-1 min-w-0 bg-[#141418] border border-white/15 rounded-lg px-3 py-2 text-xs text-[#F8F6F2] outline-none focus:border-[#C5A059]"
            />
            <button
              type="submit"
              disabled={submittingNews}
              className="px-4 py-2 bg-[#C5A059] hover:bg-[#d6b26b] disabled:opacity-50 text-[#0B0B0D] font-bold text-xs uppercase tracking-wider rounded-lg shrink-0"
            >
              Join
            </button>
          </form>
        </div>
      </div>

      <div className="max-w-7xl mx-auto pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-neutral-500">
        <p>© {CURRENT_YEAR} scissors.closet Luxury Retail Pvt. Ltd. All rights reserved.</p>
        <div className="flex flex-wrap items-center gap-5">
          <button onClick={() => setPolicyModal('shipping')} className="hover:text-[#C5A059]">
            Shipping & Returns
          </button>
          <button onClick={() => setPolicyModal('privacy')} className="hover:text-[#C5A059]">
            Privacy Policy
          </button>
          <button onClick={() => setPolicyModal('terms')} className="hover:text-[#C5A059]">
            Terms & Online Payments
          </button>
          <Link to="/admin" className="hover:text-[#C5A059]">
            Owner Portal
          </Link>
        </div>
      </div>

      {/* Contact Concierge Modal */}
      {contactOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setContactOpen(false)} className="fixed inset-0 bg-black/80 backdrop-blur-sm" />
          <div className="relative z-10 w-full max-w-md rounded-3xl bg-[#141418] border border-white/15 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl font-semibold text-[#F8F6F2]">Contact Concierge</h3>
              <button onClick={() => setContactOpen(false)} aria-label="Close">
                <X className="w-5 h-5 text-neutral-400" />
              </button>
            </div>
            <form onSubmit={handleContactSubmit} className="space-y-3 text-xs">
              <input
                required
                placeholder="Your Name"
                value={contactForm.name}
                onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
              />
              <input
                required
                type="email"
                placeholder="Email Address"
                value={contactForm.email}
                onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
              />
              <input
                placeholder="Subject (Sizing, Order ID, Styling)"
                value={contactForm.subject}
                onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
              />
              <textarea
                required
                rows={4}
                placeholder="How may our atelier assist you?"
                value={contactForm.message}
                onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                className="w-full bg-[#0B0B0D] border border-white/15 rounded-xl px-3.5 py-2.5 text-[#F8F6F2]"
              />
              <button
                type="submit"
                className="w-full py-3 bg-[#C5A059] text-[#0B0B0D] font-bold uppercase tracking-widest rounded-xl flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" /> Send Message
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Policy Modal */}
      {policyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setPolicyModal(null)} className="fixed inset-0 bg-black/80 backdrop-blur-sm" />
          <div className="relative z-10 w-full max-w-lg rounded-3xl bg-[#141418] border border-white/15 p-6 sm:p-8 space-y-4 text-xs text-neutral-300 leading-relaxed">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl font-semibold text-[#F8F6F2]">
                {policyModal === 'shipping'
                  ? 'Insured Shipping & Exchanges'
                  : policyModal === 'privacy'
                  ? 'Privacy & Data Security'
                  : 'Terms & Prepaid Online Payments'}
              </h3>
              <button onClick={() => setPolicyModal(null)} aria-label="Close">
                <X className="w-5 h-5 text-neutral-400" />
              </button>
            </div>
            {policyModal === 'shipping' && (
              <p>
                Orders above ₹4,999 qualify for complimentary insured express shipping via BlueDart / Shiprocket
                partners. Live AWB tracking numbers and courier event logs appear in your Account once allocated by
                the courier. 14-day size exchanges are available on unworn garments with tags intact.
              </p>
            )}
            {policyModal === 'privacy' && (
              <p>
                Customer accounts, addresses, and orders are protected by PostgreSQL Row Level Security. Payment
                credentials are processed solely via encrypted Razorpay Checkout and never stored on our servers.
              </p>
            )}
            {policyModal === 'terms' && (
              <p>
                To guarantee insured handling, scissors.closet accepts verified online payments only (UPI, Cards,
                NetBanking via Razorpay). Cash on Delivery (COD) is strictly unavailable. Orders are confirmed only
                after server-side cryptographic signature verification.
              </p>
            )}
          </div>
        </div>
      )}
    </footer>
  );
};
