import { FeatureIcon, Logo } from '@/components/marks';

/** The four promises from the app's welcome screen, in the prototype's words. */
const FEATURES = [
  { icon: 'cam', title: 'Photographs only', body: 'No video, reels or stories. Up to 10 photos per post, shown uncropped.' },
  { icon: 'seal', title: 'Verified with RAW', body: 'Match photos to their RAW files and they carry a verified badge.' },
  { icon: 'spark', title: 'AI is labelled', body: 'AI edits are fine and get a label. Generated images are not allowed.' },
  { icon: 'cal', title: 'One post a day', body: 'Share your best frames, not the whole shoot.' },
] as const;

/** The web app (app.<domain>). Store badges join it once the apps are listed. */
const APP_URL = process.env.NEXT_PUBLIC_APP_URL;

export default function Home() {
  return (
    <main className="welcome">
      <div className="appicon">
        <Logo size={48} />
      </div>
      <h1>LightStack</h1>
      <p className="sub">Photo sharing for photographers.</p>
      <ul className="feats">
        {FEATURES.map(f => (
          <li key={f.title}>
            <span className={f.icon === 'seal' ? 'fi b' : 'fi'}>
              <FeatureIcon name={f.icon} />
            </span>
            <div>
              <b>{f.title}</b>
              <p>{f.body}</p>
            </div>
          </li>
        ))}
      </ul>
      {APP_URL ? (
        <a className="get" href={APP_URL}>
          Open LightStack
        </a>
      ) : null}
      <p className="fine">LightStack is in a private beta. Join with the invite link you were sent.</p>
      <p className="foot">LightStack, photo sharing for photographers</p>
    </main>
  );
}
