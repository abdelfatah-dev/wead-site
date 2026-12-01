import Badge from './Badge.jsx';
import { SUBSCRIPTION_STATUS } from '../../utils/labels.js';

export default function SubscriptionBadge({ status }) {
  const info = SUBSCRIPTION_STATUS[status];
  return info ? <Badge tone={info.tone}>{info.label}</Badge> : <Badge tone="neutral">غير متاح</Badge>;
}