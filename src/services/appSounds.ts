import { getAppAssetUrl } from './workoutMedia';

const accountCreatedSoundUrl = getAppAssetUrl('sound/SUCCESS ACOUNT CRETING.wav');
const notificationSoundUrl = getAppAssetUrl('sound/GET NOTIFICATION.wav');
const reactionSoundUrl = getAppAssetUrl('sound/reactions.wav');
const myPlanSoundUrl = getAppAssetUrl('sound/Myplan.wav');

const playSound = (url: string) => {
  if (typeof window === 'undefined') return;

  const audio = new Audio(url);
  audio.preload = 'auto';
  audio.volume = 1;

  void audio.play().catch(() => {
    // Browsers may block automatic audio until the user has interacted with the app.
  });
};

export const playAccountCreatedSound = () => {
  playSound(accountCreatedSoundUrl);
};

export const playNotificationSound = () => {
  playSound(notificationSoundUrl);
};

export const playBadgeCelebrationSound = () => {
  playSound(notificationSoundUrl);
};

export const playReactionSound = () => {
  playSound(reactionSoundUrl);
};

export const playMyPlanSound = () => {
  playSound(myPlanSoundUrl);
};
