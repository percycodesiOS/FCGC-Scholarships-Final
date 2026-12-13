import ScoreBoard from './ScoreBoard';

export const metadata = {
  title: 'FCGC Committee Interview Scoring Portal (Preview)',
  description: 'Interactive committee interview scoring and ranking prototype for the Fox Chapel Golf Club Scholarship Foundation.',
  robots: { index: false, follow: false },
};

export default function ScorePage() {
  return <ScoreBoard />;
}
