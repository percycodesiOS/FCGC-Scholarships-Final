import './globals.css';
export const metadata={title:'Fox Chapel Golf Club Scholarship Foundation',description:'The 2027 scholarship application guide for Fox Chapel Golf Club employees, children of employees, and caddies.',icons:{icon:'/fcgc-crest.gif'},robots:{index:false,follow:false}};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="/review-widget.css?v=20261215-1" />
        <script defer src="/review-widget.js?v=20261215-1" />
      </head>
      <body>{children}</body>
    </html>
  );
}
