import Image from "next/image";

// The SETTER logo: the nail emblem (public/logo-mark.png, cut from the brand logo) above the wordmark.
// The same emblem is the browser tab icon (src/app/icon.png).
export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  const lg = size === "lg";
  return (
    <span className="inline-flex flex-col items-center" dir="ltr">
      <Image
        src="/logo-mark.png"
        alt=""
        width={211}
        height={240}
        priority
        className={lg ? "mb-3 h-16 w-auto" : "mb-2 h-10 w-auto"}
      />
      <span className={`wordmark ${lg ? "text-3xl" : "text-2xl"}`}>SETTER</span>
      <span className="wordmark-sub mt-1.5">The Nail Protocol</span>
    </span>
  );
}
