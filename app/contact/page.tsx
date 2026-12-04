"use client";

import { useState } from "react";
import { Mail } from "lucide-react";

export default function ContactPage() {
  const [opened, setOpened] = useState(false);
  return <div className="site-container">
    <header className="page-intro"><p className="eyebrow">Contact LearnPik</p><h1>Let’s make learning clearer.</h1><p>A question about a resource, your account or contributing to the library? Tell us what you need help with.</p></header>
    <div className="contact-layout">
      <section><div className="contact-card"><Mail size={24} aria-hidden="true" /><h2 className="mt-5">Send us an email</h2><p>For account help, resource corrections or access enquiries, email our support team.</p><a className="text-link" href="mailto:support@learnpik.com">support@learnpik.com</a><p>Please include a link to the resource when reporting a mistake. Never send your password or payment details.</p></div><p className="text-sm text-brand-muted leading-7 mt-6">Contributing a visual? Start with our <a className="text-link" href="/guidelines">content guidelines</a>.</p></section>
      <section className="contact-card"><h2>Prepare your message</h2><p>This form opens a draft in your email app. Your message is sent only when you send that email.</p>
        <form className="auth-form mt-6" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const subject = String(data.get("subject") || "LearnPik support").trim();
          const body = `Name: ${data.get("name")}\nReply to: ${data.get("email")}\n\n${data.get("message")}`;
          window.location.href = `mailto:support@learnpik.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
          setOpened(true);
        }}>
          <div><label className="field-label" htmlFor="contact-name">Your name</label><input className="form-control" id="contact-name" name="name" autoComplete="name" required maxLength={100} /></div>
          <div><label className="field-label" htmlFor="contact-email">Email address</label><input className="form-control" id="contact-email" name="email" type="email" autoComplete="email" required maxLength={254} /></div>
          <div><label className="field-label" htmlFor="contact-subject">Subject</label><input className="form-control" id="contact-subject" name="subject" required maxLength={160} /></div>
          <div><label className="field-label" htmlFor="contact-message">How can we help?</label><textarea className="form-control" id="contact-message" name="message" rows={5} required minLength={10} maxLength={4000} /></div>
          <button className="button" type="submit">Open email draft</button>
          {opened && <p className="notice" role="status">If your email app did not open, copy your message into an email to support@learnpik.com. Nothing has been sent from this website.</p>}
        </form>
      </section>
    </div>
  </div>;
}
