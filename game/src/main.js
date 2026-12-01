// Boot and the one loop: input is read every frame, the world animates in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between four
// screens: title, play, paused and game over; the night report is an overlay on play.
//
// ?seed=N fixes the weather, pests and weeds. ?shot=start|play|harvest|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, CROPS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  createWorld, EVENT_BEE, EVENT_COIN, EVENT_DAY, EVENT_ERROR, EVENT_GOAL,
  EVENT_HARVEST, EVENT_OVER, EVENT_PLANT, EVENT_RAIN, EVENT_SHOVEL,
  EVENT_SPROUT, EVENT_SQUASH, EVENT_WATER, EVENT_WIN,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE, createInput,
} from './input.js';
import {
  BUTTONS, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
  createRenderer, hitButton, hitTest,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { x: scene.mouseX ?? -1, y: scene.mouseY ?? -1, down: false }, world.state.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // A read-only handle for headless play-tests; the game itself never reads it.
  window.__sunpatch = world;

  function announce(message) {
    status.textContent = message;
  }

  function playSound(events) {
    if (events & EVENT_PLANT) audio.plant();
    if (events & EVENT_WATER) audio.water();
    if (events & EVENT_HARVEST) audio.harvest();
    if (events & EVENT_COIN) audio.coin();
    if (events & EVENT_SQUASH) audio.squash();
    if (events & EVENT_SHOVEL) audio.shovel();
    if (events & EVENT_ERROR) audio.error();
    if (events & EVENT_GOAL) audio.goal();
    if (events & EVENT_DAY) audio.dayEnd();
    if (events & EVENT_RAIN) audio.rain();
    if (events & EVENT_SPROUT) audio.sprout();
    if (events & EVENT_BEE) audio.bee();
    if (events & EVENT_WIN) audio.win();
    if (events & EVENT_OVER) audio.lose();
  }

  function score() {
    return world.state.totalEarned + world.state.totalHarvests * 10 + world.state.goalsDone * 100;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant a seed, water it, harvest it, sell it.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (score() > best) {
      best = score();
      saveBest(best);
    }
    announce(world.state.over === 'win'
      ? `A year well grown. Score ${score()}. Best ${best}.`
      : `The garden faded. Score ${score()}. Best ${best}.`);
  }

  function handleClick(click) {
    if (!click) return;
    audio.unlock();
    const state = world.state;
    if (screen === SCREEN_TITLE) {
      if (hitButton(BUTTONS.start, click.x, click.y)) startGame();
      return;
    }
    if (screen === SCREEN_OVER) {
      if (hitButton(BUTTONS.again, click.x, click.y)) startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      return;
    }
    // Play screen.
    if (state.night) {
      if (hitButton(BUTTONS.night, click.x, click.y)) {
        playSound(world.startDay());
        if (state.over === 'win') endGame();
      }
      return;
    }
    const hit = hitTest(click.x, click.y);
    if (hit !== null) {
      if (hit.kind === 'seed') {
        // An empty card buys one seed; a stocked card selects it.
        if ((state.seeds[CROPS[hit.index].id] ?? 0) <= 0) {
          playSound(world.buySeed(hit.index));
        } else {
          state.tool = 'seed';
          state.seedIndex = hit.index;
          audio.plant();
        }
      } else if (hit.kind === 'tool') {
        if (hit.tool === 'spray') playSound(world.sprayAll());
        else {
          state.tool = hit.tool;
          audio.plant();
        }
      } else if (hit.kind === 'sell') {
        playSound(world.sellBasket());
      } else if (hit.kind === 'endDay') {
        const events = world.endDay();
        playSound(events);
        if (events & EVENT_WIN) {
          // The win screen shows after the night report is dismissed; endDay already
          // set over='win', so dismiss the report straight to the over screen.
          if (!state.night) endGame();
        } else if (events & EVENT_OVER) endGame();
        announce(`Day ${state.day} begins.`);
      }
      return;
    }
    const plot = world.plotAt(click.x, click.y);
    if (plot >= 0) {
      const events = world.useTool(plot);
      playSound(events);
      if (events & EVENT_OVER) endGame();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      audio.setMuted(!audio.isMuted());
      announce(audio.isMuted() ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      else if (world.state.night) {
        playSound(world.startDay());
        if (world.state.over === 'win') endGame();
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_END_DAY && screen === SCREEN_PLAY && !world.state.night) {
      const events = world.endDay();
      playSound(events);
      if (events & EVENT_WIN) {
        if (!world.state.night) endGame();
      } else if (events & EVENT_OVER) endGame();
    }
    const toolKey = input.takeToolKey();
    if (toolKey && screen === SCREEN_PLAY) {
      world.state.tool = toolKey;
    }
    const seedKey = input.takeSeedKey();
    if (seedKey >= 0 && seedKey < 6 && screen === SCREEN_PLAY) {
      world.state.tool = 'seed';
      world.state.seedIndex = seedKey;
    }
  }

  function step() {
    world.tick(STEP);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClick(input.takeClick());
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    if (world.state.over === 'win' && screen === SCREEN_PLAY && !world.state.night) endGame();
    renderer.draw(world.state, screen, best, input.mouse(), world.state.time);
  }

  // Leaving the tab pauses a running game rather than letting the garden sit unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunpatch Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
