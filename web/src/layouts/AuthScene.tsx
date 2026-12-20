// Keep the same backdrop when switching between authentication routes.
export default function AuthScene() {
  return (
    <div className="lake-scene" aria-hidden="true">
      <div />
      <span />
    </div>
  );
}
