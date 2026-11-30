import Link from "next/link";
import { smsHref, telHref } from "@/config/store";
import { CalcIcon, ChatIcon, PhoneIcon } from "./Icons";

/** Call / Text / Get estimate, pinned to the bottom on phones. */
export function StickyMobileBar() {
  const sms = smsHref();
  const item = "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold";
  return (
    <nav aria-label="Quick actions" className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      <div className="flex">
        <a href={telHref()} className={`${item} text-slate-800`}>
          <PhoneIcon className="h-5 w-5" />
          Call
        </a>
        {sms && (
          <a href={sms} className={`${item} text-slate-800`}>
            <ChatIcon className="h-5 w-5" />
            Text
          </a>
        )}
        <Link href="/estimate" className={`${item} bg-accent text-white`}>
          <CalcIcon className="h-5 w-5" />
          Get estimate
        </Link>
      </div>
    </nav>
  );
}
