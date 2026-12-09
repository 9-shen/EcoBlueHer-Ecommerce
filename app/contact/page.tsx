'use client';

import React, { useState } from 'react';
import { StorefrontShell } from '@/components/StorefrontShell';
import { useApp } from '@/lib/store';

export default function ContactPage() {
  const { state, submitContactMessage } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    submitContactMessage({
      name: name.trim(),
      email: email.trim(),
      subject: subject.trim() || 'General Inquiry',
      message: message.trim(),
    });
    setName('');
    setEmail('');
    setSubject('');
    setMessage('');
    setSent(true);
  };

  return (
    <StorefrontShell>
      <div className="max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5">
            <h1 className="font-display text-3xl font-medium text-slate-900">Contact Studio</h1>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Questions regarding custom trade orders, affiliate partnerships, or delivery schedules
              are routed straight to our Casablanca concierge inbox.
            </p>
            <dl className="mt-8 space-y-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Address</dt>
                <dd className="mt-0.5 text-slate-900">{state.settings.address}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Concierge Email</dt>
                <dd className="mt-0.5 font-mono text-slate-900">{state.settings.supportEmail}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Telephone</dt>
                <dd className="mt-0.5 font-mono text-slate-900">{state.settings.phone}</dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            {sent ? (
              <div className="py-8 text-center">
                <h2 className="text-lg font-semibold text-slate-900">Message Received</h2>
                <p className="mt-2 text-sm text-slate-600">
                  Your message is now visible in Admin CMS → Contact Inbox.
                </p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="mt-6 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md cursor-pointer"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-name" className="block text-xs font-medium text-slate-700 mb-1">
                      Name *
                    </label>
                    <input
                      id="contact-name"
                      required
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="block text-xs font-medium text-slate-700 mb-1">
                      Email *
                    </label>
                    <input
                      id="contact-email"
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="contact-subject" className="block text-xs font-medium text-slate-700 mb-1">
                    Subject
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Order inquiry or partnership"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="contact-message" className="block text-xs font-medium text-slate-700 mb-1">
                    Message *
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
                >
                  Send Message
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </StorefrontShell>
  );
}
