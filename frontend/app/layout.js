import "@fontsource-variable/inter";
import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/dm-sans/700.css";
import { AuthProvider } from "@/context/AuthContext";
import { LocationProvider } from "@/context/LocationContext";
import { StoreProvider } from "@/context/StoreContext";
import { ToastProvider } from "@/components/ui/Toast";
import ChatWidget from "@/components/assistant/ChatWidget";
import "./globals.css";

export const metadata = {
  title: "Nivaas — Build or buy your home in Hyderabad",
  description:
    "Plan your home build with budgets at today's local prices, find verified developers, interiors, paints and workers, or walk through homes room by room before you visit.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <LocationProvider>
            <StoreProvider>
              <ToastProvider>
                {children}
                <ChatWidget />
              </ToastProvider>
            </StoreProvider>
          </LocationProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
