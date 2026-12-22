/**
 * Photos and videos shown on the Build Log.
 *
 * To add a PHOTO:
 *   1. Put it in src/assets/media/ (WebP or JPG, ideally no wider than 1600 px).
 *   2. Import it below, like the others:   import myPhoto from '../assets/media/my-photo.webp';
 *   3. Add an item to the list:             { type: 'photo', src: myPhoto, caption: 'What it shows' },
 *   Astro makes smaller, faster copies automatically and removes any location data.
 *
 * To add a VIDEO:
 *   1. Put the .mp4 file in public/media/ (keep it well under 100 MB; strip its metadata first).
 *   2. Optionally add a poster frame to src/assets/media/ and import it.
 *   3. Add an item:   { type: 'video', src: '/media/my-video.mp4', poster: myPoster, caption: 'What it shows' },
 *
 * The caption appears under each item and is also the photo's alt text, so say what it shows.
 * The original, full-size files are kept in media-originals/ (git-ignored).
 */
import type { ImageMetadata } from 'astro';

import hero from '../assets/media/hero.webp';
import robotSide from '../assets/media/robot-side.webp';
import robotBack from '../assets/media/robot-back.webp';
import partsLaidOut from '../assets/media/parts-laid-out.webp';
import chassisAndMotors from '../assets/media/chassis-and-motors.webp';
import greenPaperPieces from '../assets/media/green-paper-pieces.webp';
import lowerLevelLayout from '../assets/media/lower-level-layout.webp';
import irRemote from '../assets/media/ir-remote.webp';
import raspberryPi5 from '../assets/media/raspberry-pi-5.webp';
import firstSoundTest from '../assets/media/first-sound-test.webp';
import buttonAndLedWiring from '../assets/media/button-and-led-wiring.webp';
import wiringBetweenLevels from '../assets/media/wiring-between-levels.webp';
import videoPoster from '../assets/media/video-poster.webp';
import likithWithRobot from '../assets/media/likith-with-robot.webp';

export type MediaItem =
  | { type: 'photo'; src: ImageMetadata; caption: string }
  | { type: 'video'; src: string; poster?: ImageMetadata; caption: string };

/** The front view used on the Home page. */
export const heroPhoto = hero;

/** The maker with the robot, on the About page. */
export const makerPhoto = likithWithRobot;

export const media: MediaItem[] = [
  { type: 'photo', src: hero, caption: 'The finished creature, front view' },
  { type: 'photo', src: robotSide, caption: 'Side view: two levels on two wheels' },
  { type: 'photo', src: robotBack, caption: 'Back view: both speakers sit at the back' },
  { type: 'photo', src: partsLaidOut, caption: 'The parts, laid out before the build' },
  { type: 'photo', src: chassisAndMotors, caption: 'The chassis with both motors and wheels' },
  { type: 'photo', src: greenPaperPieces, caption: 'Cutting the green paper body' },
  { type: 'photo', src: lowerLevelLayout, caption: 'Lower level: UNO, L293D breadboard, battery holder' },
  { type: 'photo', src: irRemote, caption: 'The IR remote that drives the wheels' },
  { type: 'photo', src: raspberryPi5, caption: 'Raspberry Pi 5 with its cooling fan' },
  { type: 'photo', src: firstSoundTest, caption: 'First sound test: Pi, USB sound card, speakers' },
  { type: 'photo', src: buttonAndLedWiring, caption: 'Wiring the push-to-talk button and green LED' },
  { type: 'photo', src: wiringBetweenLevels, caption: 'Between the levels: the UNO’s wiring' },
  {
    type: 'video',
    src: '/media/creature-demo.mp4',
    poster: videoPoster,
    caption: 'This Time, the Creator Stays',
  },
];
