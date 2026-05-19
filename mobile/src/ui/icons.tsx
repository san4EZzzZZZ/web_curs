import Svg, { Circle, Path, Rect } from "react-native-svg";

export function UserIcon({ color = "#5F584D" }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Circle cx="12" cy="8" r="3.5" fill="none" stroke={color} strokeWidth={2} />
      <Path
        d="M5 19c.7-3 3.1-4.8 7-4.8s6.3 1.8 7 4.8"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function LockIcon({ color = "#5F584D" }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path
        d="M8 10V8a4 4 0 1 1 8 0v2"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Rect x={6} y={10} width={12} height={10} rx={2} fill="none" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

export function MailIcon({ color = "#5F584D" }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path
        d="M4.5 6.5h15A1.5 1.5 0 0 1 21 8v9.5A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5V8A1.5 1.5 0 0 1 4.5 6.5Z"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path d="M4.5 8l7.5 6 7.5-6" fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}

export function EyeIcon({ color = "#5F584D" }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path
        d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="12" cy="12" r="2.5" fill="none" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

export function EyeOffIcon({ color = "#5F584D" }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path
        d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="12" cy="12" r="2.5" fill="none" stroke={color} strokeWidth={2} />
      <Path d="M4 4l16 16" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}
