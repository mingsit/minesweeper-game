import "./globals.css";

export const metadata = {
  title: "Minesweeper to the Rescue",
  description: "Action minesweeper: rescue the target and reach extraction.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
