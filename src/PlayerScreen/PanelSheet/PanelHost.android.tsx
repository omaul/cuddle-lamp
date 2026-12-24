import React from 'react';
import { Modal } from 'react-native';
import type { PanelHostProps } from './PanelHost';

/** На Android экран не доходит до краёв, поэтому подложку на весь дисплей даёт системное окно. */
const PanelHost: React.FC<PanelHostProps> = ({ onRequestClose, children }) => (
    <Modal transparent onRequestClose={onRequestClose}>{children}</Modal>
);

export default PanelHost;
