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

