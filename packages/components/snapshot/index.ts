import { Snapshot } from './snapshot.tsx';
import { snapdomProvider } from './provider/snapdom';
import './style.scss';

export type { SnapshotProvider, SnapshotHandle, SnapshotCapture, SnapshotResult } from './provider/types';

export {
	Snapshot,
	snapdomProvider
};
