// The studio's contact form, written once. The home page and the Design page both end with it.
document.currentScript.insertAdjacentHTML('beforebegin', `
<section class="scene touch" id="contact"><div class="stage">
  <canvas class="water" data-src="${new URL('sunset.webp', document.currentScript.src)}" data-line=".53" aria-hidden="true"></canvas>
  <div class="reach">
    <div class="hello">
      <h2 class="hero" data-t="z1">Get in touch</h2>
      <p class="lead" data-t="z2">Have a design in mind? Tell us about it.</p>
    </div>
    <form>
      <fieldset><legend data-t="z4">What is it about?</legend><label><input type="radio" name="about"><span data-t="z5">Poster</span></label><label><input type="radio" name="about"><span data-t="z6">Infographic</span></label><label><input type="radio" name="about"><span data-t="z7">Exhibition</span></label><label><input type="radio" name="about"><span data-t="z8">Flyer</span></label><label><input type="radio" name="about"><span data-t="z9">Something else</span></label></fieldset>
      <label for="email" data-t="z11">Your email</label>
      <input id="email" name="email" type="email" autocomplete="email" maxlength="254" pattern="[^\\s@]+@[^\\s@]+\\.[^\\s@]+" required>
      <label for="message" data-t="z10">Your message</label>
      <textarea id="message" name="message" rows="4" maxlength="5000" required></textarea>
      <label class="sum"><span><span data-t="z13">Are you a person?</span> <b></b> =</span><input name="sum" inputmode="numeric" autocomplete="off" required></label>
      <button class="pill" data-t="z12">Send</button>
      <div role="status">
        <p class="note" data-t="z14" data-when="wait" hidden>Sending…</p>
        <p class="note" data-t="z15" data-when="sent" hidden>Sent, thank you! We’ll reply to your email address.</p>
        <p class="note" data-t="z16" data-when="sum" hidden>That answer isn’t right. Please try the sum again.</p>
        <p class="note" data-t="z17" data-when="lost" hidden>We couldn’t connect, so your message may not have been sent.</p>
        <p class="note" data-t="z18" data-when="busy" hidden>That was a lot of messages in a short time. Please wait a minute and send it again.</p>
        <p class="note" data-t="z19" data-when="fail" hidden>Something went wrong on our side, and your message was not sent.</p>
        <p class="note" data-when="lost busy fail" hidden><span data-t="z20">Your message is still here. You can also send it with your own email app:</span> <a>debra321@hotmail.com</a></p>
      </div>
    </form>
    <div class="place"><img src="${new URL('hsinchu.webp', document.currentScript.src)}" alt="Map of Hsinchu City"><a href="https://www.openstreetmap.org/copyright">© OpenMapTiles © OpenStreetMap</a></div>
  </div>
  <p class="rights">© <span id="year">2027</span> Ethos Studio</p>
</div></section>
`)
