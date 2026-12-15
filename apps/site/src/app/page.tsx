import { FeatureIcon, Wordmark } from '@/components/marks';

/** The promises from the app's welcome screen, in the prototype's words. Verified with RAW is left out at Chris's request. */
const FEATURES = [
  { icon: 'cam', title: 'Photographs only', body: 'No video, reels or stories. Up to 10 photos per post, shown uncropped.' },
  { icon: 'spark', title: 'AI is labelled', body: 'AI edits are fine and get a label. Generated images are not allowed.' },
  { icon: 'people', title: 'Your feed, your choice', body: 'Following, Friends or Everyone. You decide what you see.' },
] as const;

/** The web app (app.<domain>). Store badges join it once the apps are listed. */
const APP_URL = process.env.NEXT_PUBLIC_APP_URL;

export default function Home() {
  return (
    <main className="welcome">
      <h1 className="wmh">
        <Wordmark label="Lightstack" />
      </h1>
      <p className="sub">Photo sharing for photographers.</p>
      <ul className="feats">
        {FEATURES.map(f => (
          <li key={f.title}>
            <span className="fi">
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
          Open in Lightstack
        </a>
      ) : null}
      <p className="fine">Lightstack is in a private beta. Join with the invite link you were sent.</p>
      <p className="foot">Lightstack, photo sharing for photographers</p>
    </main>
  );
}
