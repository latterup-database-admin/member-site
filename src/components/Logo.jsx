import logo from "../assets/latterup-logo.png";

// The Latter UP logo. Set the height with className (e.g. "h-10"); width follows.
export default function Logo({ className = "h-10" }) {
  return <img src={logo} alt="Latter UP" className={`w-auto select-none ${className}`} draggable="false" />;
}