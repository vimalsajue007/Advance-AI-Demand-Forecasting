import Sidebar from "./Sidebar";
import NotificationBell from "../notifications/NotificationBell";
import { useAuth } from "../../hooks/useAuth";

export default function Layout({ children }) {
  const { user } = useAuth();
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        {/* Top bar */}
        <header className="bg-white/60 backdrop-blur-sm border-b border-primary-100 px-6 py-3 flex items-center justify-between sticky top-0 z-40">
          <div />
          <div className="flex items-center gap-3">
            <NotificationBell />
            <div className="text-xs text-primary-500">
              {new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-auto scrollbar-thin">
          <div className="p-6 max-w-7xl mx-auto animate-fade-in">{children}</div>
        </main>
      </div>
    </div>
  );
}
