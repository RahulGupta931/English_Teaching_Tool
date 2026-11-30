import { Image, type ImageStyle, type StyleProp } from "react-native";

/** The Rakkoon raccoon (the app icon) as a rounded tile: sign-in, support and anywhere the logo shows. */
export function BrandMark({ size = 40, round, style }: { size?: number; round?: boolean; style?: StyleProp<ImageStyle> }) {
  return (
    <Image source={require("../../assets/images/icon.png")} accessibilityLabel="Rakkoon"
      style={[{ width: size, height: size, borderRadius: round ? size / 2 : size * 0.3, backgroundColor: "#FDF6EA" }, style]} />
  );
}

// Each pose's image and its height/width ratio (transparent backgrounds).
const POSES = {
  wave: { src: require("../../assets/images/mascot.png"), ratio: 593 / 640 }, // standing, waving
  sit: { src: require("../../assets/images/mascot-sit.png"), ratio: 1 }, // sitting, waving
  run: { src: require("../../assets/images/mascot-run.png"), ratio: 511 / 560 }, // running to the left
  point: { src: require("../../assets/images/mascot-point.png"), ratio: 625 / 560 }, // pointing to the right
};

/** The Rakkoon mascot, decorative only. Width sets the size. */
export function Mascot({ pose = "wave", width = 80, style }: { pose?: keyof typeof POSES; width?: number; style?: StyleProp<ImageStyle> }) {
  const p = POSES[pose];
  return (
    <Image source={p.src} accessible={false} importantForAccessibility="no"
      style={[{ width, height: width * p.ratio }, style]} resizeMode="contain" />
  );
}

/** Raccoon with the "Rakkoon" name under it (the splash image). */
export function BrandWordmark({ size = 160 }: { size?: number }) {
  return <Image source={require("../../assets/images/splash-icon.png")} accessibilityLabel="Rakkoon" style={{ width: size, height: size }} resizeMode="contain" />;
}
