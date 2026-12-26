import { Component } from "react";
import { STORAGE_KEY, decodeStoredApps, safeStorageCandidates } from "../storage";
import { downloadFile } from "../utils/download";

/**
 * Shows a way back when a screen crashes, instead of a blank page. The usual
 * cause is harmless: a tab left open across a deploy asks for a file that has
 * since been replaced, and a reload fixes it.
 */
export default class ErrorBoundary extends Component {
  state = { error: null, note: "" };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Screen crashed:", error, info?.componentStack);
  }

  // Reads storage directly, so it works even when the tracker itself can't render.
  downloadBackup = async () => {
    const candidates = await safeStorageCandidates(STORAGE_KEY);
    const saved = candidates.find((item) => decodeStoredApps(item.value)?.apps);
    if (!saved) {
      this.setState({ note: "No saved applications were found in this browser." });
      return;
    }
    downloadFile(`job-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`, saved.value, "application/json");
    this.setState({ note: "Backup downloaded." });
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="empty-state" role="alert">
        <p className="empty-state__text"><strong>This screen ran into a problem.</strong></p>
        <p className="empty-state__text">
          {this.props.offerBackup ? "Your saved applications are still in this browser. " : ""}Reloading usually fixes it.
        </p>
        <div className="empty-state__actions">
          <button type="button" className="modal-button modal-button--primary" onClick={() => window.location.reload()}>Reload the page</button>
          {this.props.offerBackup && (
            <button type="button" className="modal-button modal-button--secondary" onClick={this.downloadBackup}>Download a backup</button>
          )}
        </div>
        {this.state.note && <p className="empty-state__text">{this.state.note}</p>}
      </div>
    );
  }
}
