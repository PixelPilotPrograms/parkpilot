import { icon } from './icons.js';

export function helpModalHTML() {
  return `
    <div class="modal-backdrop">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="helpTitle">
        <div class="modal-head">
          <div>
            <span class="eyebrow">ParkPilot field guide</span>
            <h2 id="helpTitle">How to run your park</h2>
          </div>
          <button class="modal-close" type="button" data-close aria-label="Close help">${icon('close')}</button>
        </div>
        <p class="modal-lead">Build rides, keep guests fed and comfy, and grow Maple Meadows from a quiet lawn into a five-star smash.</p>
        <div class="help-steps">
          <div class="help-step">
            <div class="help-step-num">1</div>
            <h3>Build something fun</h3>
            <p>Pick a ride, stall, path or decoration in the build menu. Left-click the park to place it. Paths must run from the gate to an attraction before guests can use it.</p>
          </div>
          <div class="help-step">
            <div class="help-step-num">2</div>
            <h3>Keep guests happy</h3>
            <p>Hungry, thirsty or tired guests spend less and go home early. Put stalls and restrooms beside paths, and scatter scenery nearby to raise charm.</p>
          </div>
          <div class="help-step">
            <div class="help-step-num">3</div>
            <h3>Set prices and grow</h3>
            <p>Click any ride or stall to change its price. Raise it a dollar at a time and watch guest thoughts. Higher ratings unlock bigger rides and bring more guests.</p>
          </div>
        </div>
        <div class="help-controls">
          <div class="help-control"><span>Place or select</span><kbd>Left click</kbd></div>
          <div class="help-control"><span>Cancel tool / close</span><kbd>Right click</kbd></div>
          <div class="help-control"><span>Orbit the camera</span><kbd>Drag</kbd></div>
          <div class="help-control"><span>Pan the camera</span><kbd>Right-drag</kbd> or <kbd>W A S D</kbd></div>
          <div class="help-control"><span>Zoom in / out</span><kbd>Scroll</kbd></div>
          <div class="help-control"><span>Rotate item</span><kbd>R</kbd></div>
          <div class="help-control"><span>Bulldoze tool</span><kbd>B</kbd></div>
          <div class="help-control"><span>Pause / resume</span><kbd>Space</kbd></div>
        </div>
        <div class="modal-actions">
          <button class="btn btn-primary" type="button" data-close data-autofocus>Let's build</button>
        </div>
      </div>
    </div>
  `;
}

export function newParkModalHTML() {
  return `
    <div class="modal-backdrop">
      <div class="modal is-small" role="dialog" aria-modal="true" aria-labelledby="newTitle">
        <div class="modal-head">
          <div>
            <span class="eyebrow">Start over</span>
            <h2 id="newTitle">A fresh park?</h2>
          </div>
          <button class="modal-close" type="button" data-close aria-label="Close">${icon('close')}</button>
        </div>
        <p class="modal-lead">This clears your current Maple Meadows from this browser. Your old park cannot be recovered.</p>
        <div class="modal-callout">${icon('warning')}<span>Rides, guests, cash and progress will all reset. A new park starts with $2,500.</span></div>
        <div class="modal-actions">
          <button class="btn btn-ghost" type="button" data-close data-autofocus>Keep my park</button>
          <button class="btn btn-danger" type="button" data-confirm-new>Start fresh</button>
        </div>
      </div>
    </div>
  `;
}
