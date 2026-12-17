import { Folder } from "lucide-react";
import type { FileEntry } from "../types";
import { getFileIconName, type FileIconName } from "../utils";

interface FileTypeIconProps {
  it: FileEntry;
  big?: boolean;
}

const BaseDoc = ({
  cls,
  fill = "#334155",
  fold = "#64748b",
  children,
}: {
  cls: string;
  fill?: string;
  fold?: string;
  children?: React.ReactNode;
}) => (
  <svg viewBox="0 0 24 24" className={cls} fill="none">
    <path d="M5 2.5A1.5 1.5 0 0 1 6.5 1H14l5 5v15.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 21.5v-19Z" fill={fill} />
    <path d="M14 1v3.5A1.5 1.5 0 0 0 15.5 6H19l-5-5Z" fill={fold} />
    {children}
  </svg>
);

const renderIconSvg = (iconName: FileIconName, cls: string) => {
  switch (iconName) {
    case "python":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none">
          <path
            d="M11.9 2C8.6 2 8.9 3.4 8.9 3.4v1.5h3.1v.5H7.2S4.5 5.1 4.5 8.5s2.3 3.3 2.3 3.3h1.4V10s-.1-2.3 2.2-2.3h3.8s2.1 0 2.1-2V3.9S16.6 2 11.9 2Zm-1.7 1.1a.6.6 0 1 1 0 1.2.6.6 0 0 1 0-1.2Z"
            fill="#3776AB"
          />
          <path
            d="M12.1 22c3.3 0 3-1.4 3-1.4v-1.5H12v-.5h4.8s2.7.3 2.7-3.1-2.3-3.3-2.3-3.3h-1.4V14s.1 2.3-2.2 2.3H9.8s-2.1 0-2.1 2v1.8S7.4 22 12.1 22Zm1.7-1.1a.6.6 0 1 1 0-1.2.6.6 0 0 1 0 1.2Z"
            fill="#FFD43B"
          />
        </svg>
      );

    case "javascript":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none">
          <rect x="2" y="2" width="20" height="20" rx="3.5" fill="#F7DF1E" />
          <path
            d="M10.4 16.7c0 1.5-.9 2.2-2.2 2.2-.9 0-1.5-.4-1.9-1l1.2-.8c.2.4.4.6.8.6.4 0 .7-.2.7-.9v-4.5h1.4v4.4Zm2.2.7c.4.7 1 1.2 2 1.2.9 0 1.5-.4 1.5-1.1 0-.7-.5-1-1.6-1.4l-.6-.2c-1.1-.4-1.8-1-1.8-2.2 0-1.1.9-2 2.2-2 1 0 1.7.3 2.2 1.2l-1.2.7c-.3-.5-.6-.7-1-.7-.5 0-.8.3-.8.7 0 .5.3.7 1.1 1l.6.2c1.3.5 2 1.1 2 2.4 0 1.4-1.1 2.2-2.6 2.2-1.5 0-2.4-.7-2.9-1.6l1.3-.7Z"
            fill="#1E1E1E"
          />
        </svg>
      );

    case "typescript":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none">
          <rect x="2" y="2" width="20" height="20" rx="3.5" fill="#3178C6" />
          <path
            d="M11.6 13.3H9.5v5.5H8v-5.5H5.9V12h5.7v1.3Zm1.1 4.1c.4.7 1 1.2 2 1.2.9 0 1.5-.4 1.5-1.1 0-.7-.5-1-1.6-1.4l-.6-.2c-1.1-.4-1.8-1-1.8-2.2 0-1.1.9-2 2.2-2 1 0 1.7.3 2.2 1.2l-1.2.7c-.3-.5-.6-.7-1-.7-.5 0-.8.3-.8.7 0 .5.3.7 1.1 1l.6.2c1.3.5 2 1.1 2 2.4 0 1.4-1.1 2.2-2.6 2.2-1.5 0-2.4-.7-2.9-1.6l1.3-.7Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case "java":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none">
          <path
            d="M10.5 3.5c1.5 1.3-1.2 2.7-.2 4.2.5.7 1.5 1.1 1.1 2-.9-.8-2.3-1.5-2.1-2.9.1-1.1 1.3-2 1.2-3.3Zm3.2 1c1 1-.8 2.1-.1 3.2.4.6 1.1.9.8 1.6-.7-.6-1.7-1.1-1.6-2.2.1-.8 1-1.5.9-2.6Z"
            fill="#F97316"
          />
          <path
            d="M6.5 11.5h9.5v3.2a4.75 4.75 0 0 1-9.5 0v-3.2Z"
            fill="#5382A1"
          />
          <path
            d="M16 12.3h1.3a1.9 1.9 0 0 1 0 3.8H16"
            stroke="#5382A1"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M5 20.3c3.5.9 9.5.9 13 0"
            stroke="#F97316"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );

    case "archive":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none">
          <rect x="3" y="3" width="18" height="18" rx="3.5" fill="#7C3AED" />
          <rect x="10.2" y="3" width="3.6" height="18" fill="#5B21B6" />
          <rect x="10.2" y="5" width="1.8" height="1.5" fill="#DDD6FE" />
          <rect x="12" y="6.8" width="1.8" height="1.5" fill="#DDD6FE" />
          <rect x="10.2" y="8.6" width="1.8" height="1.5" fill="#DDD6FE" />
          <rect x="12" y="10.4" width="1.8" height="1.5" fill="#DDD6FE" />
          <rect x="9.8" y="13" width="4.4" height="4.2" rx="1" fill="#FDE68A" />
          <circle cx="12" cy="15.4" r="0.8" fill="#78350F" />
        </svg>
      );

    case "rust":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none">
          <circle cx="12" cy="12" r="8.5" stroke="#EA580C" strokeWidth="2.6" strokeDasharray="3.2 1.8" />
          <circle cx="12" cy="12" r="6.2" fill="#1E1E24" stroke="#FB923C" strokeWidth="1.2" />
          <path
            d="M9.5 15.5v-7h3.2c1.4 0 2.3.8 2.3 2 0 .9-.5 1.6-1.3 1.9l1.6 3.1h-1.8l-1.3-2.7h-1.1v2.7H9.5Zm1.6-4h1.4c.6 0 1-.4 1-.9s-.4-.9-1-.9h-1.4v1.8Z"
            fill="#FB923C"
          />
        </svg>
      );

    case "go":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none">
          <rect x="2" y="5" width="20" height="14" rx="4" fill="#00ADD8" />
          <text
            x="12"
            y="14.8"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="8.5"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
          >
            GO
          </text>
        </svg>
      );

    case "c":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none">
          <path d="M12 2 20.5 6.9v10.2L12 22l-8.5-4.9V6.9L12 2Z" fill="#5C6BC0" />
          <path
            d="M15.2 14.3a3.6 3.6 0 1 1 0-4.6l-1.5 1a1.9 1.9 0 1 0 0 2.6l1.5 1Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case "html":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none">
          <path d="M4 3h16l-1.5 15.8L12 21l-6.5-2.2L4 3Z" fill="#E34F26" />
          <path d="M12 4.5v14.9l5.1-1.7L18.3 4.5H12Z" fill="#EF652A" />
          <path d="M8.5 9.5 6.3 12l2.2 2.5m7-5 2.2 2.5-2.2 2.5m-2.3-5.8-2.4 6.6" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "css":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none">
          <path d="M4 3h16l-1.5 15.8L12 21l-6.5-2.2L4 3Z" fill="#1572B6" />
          <path d="M12 4.5v14.9l5.1-1.7L18.3 4.5H12Z" fill="#33A9DC" />
          <path d="M7.8 9.2h8.4l-.3 2.2H9.8l.2 1.8h5.6l-.4 3.5-3.2 1-3.2-1-.2-2h1.9l.1.9 1.4.4 1.4-.4.2-1.4H8.1l-.3-5Z" fill="#FFFFFF" />
        </svg>
      );

    case "shell":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none">
          <rect x="2.5" y="3.5" width="19" height="17" rx="3" fill="#1E293B" stroke="#4ADE80" strokeWidth="1.5" />
          <path d="m7 9 3.2 3L7 15m4.8 0h4.7" stroke="#4ADE80" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "pdf":
      return (
        <BaseDoc cls={cls} fill="#DC2626" fold="#FCA5A5">
          <rect x="6.8" y="12.5" width="10.4" height="5.5" rx="1" fill="#FFFFFF" fillOpacity="0.95" />
          <text
            x="12"
            y="16.7"
            textAnchor="middle"
            fill="#DC2626"
            fontSize="4.6"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
          >
            PDF
          </text>
        </BaseDoc>
      );

    case "json":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none">
          <rect x="2.5" y="2.5" width="19" height="19" rx="3.5" fill="#27272A" stroke="#FBBF24" strokeWidth="1.4" />
          <path
            d="M9.5 7.5c-1.1 0-1.5.6-1.5 1.5v1.6c0 .7-.4 1.2-1 1.4.6.2 1 .7 1 1.4V15c0 .9.4 1.5 1.5 1.5m5-9c1.1 0 1.5.6 1.5 1.5v1.6c0 .7.4 1.2 1 1.4-.6.2-1 .7-1 1.4V15c0 .9-.4 1.5-1.5 1.5"
            stroke="#FBBF24"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "markdown":
      return (
        <BaseDoc cls={cls} fill="#334155" fold="#64748B">
          <path
            d="M8 16.5v-5l2 2.2 2-2.2v5m3.5-5v4.5m0 0-1.5-1.5m1.5 1.5 1.5-1.5"
            stroke="#E2E8F0"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </BaseDoc>
      );

    case "image":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none">
          <rect x="2.5" y="3.5" width="19" height="17" rx="3" fill="#DB2777" />
          <circle cx="8.5" cy="9" r="1.8" fill="#FDE047" />
          <path d="M4.5 18 9.5 12.5l3.5 3.5 2.8-2.8L19.5 18h-15Z" fill="#FBCFE8" />
        </svg>
      );

    case "video":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none">
          <rect x="2.5" y="4" width="19" height="16" rx="3" fill="#7C3AED" />
          <path d="M10 8.8v6.4l5.5-3.2L10 8.8Z" fill="#FFFFFF" />
        </svg>
      );

    case "audio":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none">
          <rect x="2.5" y="3.5" width="19" height="17" rx="3.5" fill="#059669" />
          <path d="M10 15.5V8.5l6-1.5v7" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="8.5" cy="15.8" r="1.7" fill="#FFFFFF" />
          <circle cx="14.5" cy="14.5" r="1.7" fill="#FFFFFF" />
        </svg>
      );

    case "text":
      return (
        <BaseDoc cls={cls} fill="#475569" fold="#94A3B8">
          <path d="M8 10.5h8M8 13.8h8M8 17h5" stroke="#E2E8F0" strokeWidth="1.4" strokeLinecap="round" />
        </BaseDoc>
      );

    default:
      return (
        <BaseDoc cls={cls} fill="#3F3F46" fold="#71717A">
          <path d="M8.5 12h7M8.5 15.5h5" stroke="#A1A1AA" strokeWidth="1.4" strokeLinecap="round" />
        </BaseDoc>
      );
  }
};

export function FileTypeIcon({ it, big }: FileTypeIconProps) {
  if (it.is_dir) {
    const c = big ? "w-12 h-12" : "w-4 h-4";
    return <Folder className={`${c} shrink-0 text-[#f0704e] fill-[#f0704e]/45`} strokeWidth={1.4} />;
  }
  const iconName = getFileIconName(it.name, false);
  const c = big ? "w-10 h-10" : "w-4 h-4";
  return <span className={`${c} shrink-0 inline-flex items-center justify-center`}>{renderIconSvg(iconName, "w-full h-full")}</span>;
}
