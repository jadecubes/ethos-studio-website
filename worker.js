// The website's only server code: it sends the contact form to the studio by email. Cloudflare serves the files itself and calls this for every other address.
export default {
  async fetch(request, env) {
    const url = new URL(request.url), reply = (status, text = '') => new Response(text, { status })
    if (url.pathname !== '/api/contact') return reply(404, 'Not found')
    if (request.method !== 'POST') return reply(405)
    if (request.headers.get('Origin') !== url.origin) return reply(403) // another website's form
    if (!(await env.LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') ?? '' })).success) return reply(429)
    const { about, email, message, sum } = await request.json().catch(() => null) ?? {}, text = (v, max) => typeof v === 'string' && v.trim() && v.length <= max
    if (!text(message, 5000) || !text(email, 254) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400)
    if (!Array.isArray(sum) || !sum.every(Number.isInteger) || sum[0] + sum[1] !== sum[2]) return reply(400) // the question that tells people from programs
    try {
      await env.EMAIL.send({
        from: { name: 'Ethos Studio website', email: 'website@ethos-studio.net' }, to: 'debra321@hotmail.com', replyTo: email,
        subject: ['Ethos Studio', text(about, 40) && about.replace(/\s+/g, ' '), email].filter(Boolean).join(' – '), text: `${message}\n\n${email}`
      })
      return reply(204, null)
    } catch (x) { return reply(502, x.code) }
  }
}
