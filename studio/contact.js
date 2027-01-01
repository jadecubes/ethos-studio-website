// The studio's contact form, written once. The home page and the Design page both end with it.
document.currentScript.insertAdjacentHTML('beforebegin', `
<section class="scene touch" id="contact"><div class="stage">
  <canvas class="water" data-src="${new URL('sunset.webp', document.currentScript.src)}" data-line=".53" aria-hidden="true"></canvas>
  <div class="reach">
    <div class="hello">
      <h2 class="hero" data-t="z1">Get in touch</h2>
      <p class="lead" data-t="z2">Have a design in mind? Tell us about it.</p>
    </div>
    <form action="mailto:debra321@hotmail.com">
      <fieldset><legend data-t="z4">What is it about?</legend><label><input type="radio" name="about"><span data-t="z5">Poster</span></label><label><input type="radio" name="about"><span data-t="z6">Infographic</span></label><label><input type="radio" name="about"><span data-t="z7">Exhibition</span></label><label><input type="radio" name="about"><span data-t="z8">Flyer</span></label><label><input type="radio" name="about"><span data-t="z9">Something else</span></label></fieldset>
      <label for="message" data-t="z10">Your message</label>
      <textarea id="message" name="message" rows="5" required></textarea>
      <button class="pill" data-t="z12">Send by email</button>
      <div role="status"><p class="note" data-t="z13" hidden>Your email app should now open with this message. If it doesn’t, write to us at debra321@hotmail.com.</p></div>
    </form>
    <div class="place"><img src="${new URL('hsinchu.webp', document.currentScript.src)}" alt="Map of Hsinchu City"><a href="https://www.openstreetmap.org/copyright">© OpenMapTiles © OpenStreetMap</a></div>
  </div>
  <p class="rights">© <span id="year">2027</span> <span data-t="z16">Ethos Studio. All rights reserved.</span></p>
</div></section>
`)
