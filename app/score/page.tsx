import ScoreBoard from './ScoreBoard';

export const metadata = {
  title: 'FCGC Scholarship Applicants Scoring Portal',
  description: 'Secure encrypted committee applicant scoring sheet and ranking portal for the Fox Chapel Golf Club Scholarship Foundation.',
  robots: { index: false, follow: false },
};

export default function ScorePage() {
  return <ScoreBoard />;
}
