interface ContactInquiry {
  name: string;
  email: string;
  phone: string;
  company: string;
  projectType: string;
  message: string;
}

export async function submitInquiry(inquiry: ContactInquiry) {
  const fields = {
    ...inquiry,
    phone: inquiry.phone || 'Not provided',
    company: inquiry.company || 'Not provided',
    projectType: inquiry.projectType || 'General Inquiry',
    _subject: `New Project Inquiry: [${inquiry.name}] - ${inquiry.projectType || 'Software Development'} | Basan Tech`,
    _replyto: inquiry.email,
    _template: 'table',
    _captcha: 'false'
  };
  // Let the browser set the multipart header so the POST needs no CORS preflight.
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.set(name, value);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch('https://formsubmit.co/ajax/basantech1@gmail.com', {
      method: 'POST',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
      body
    });

    if (!response.ok) throw new Error('Inquiry rejected');
    const data = await response.json();
    if (data?.success !== true && data?.success !== 'true') {
      throw new Error('Inquiry delivery was not confirmed');
    }
  } finally {
    clearTimeout(timeout);
  }
}
