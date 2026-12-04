/**
 * The one status → category mapping used by every status tag (phase 3 part 9a.4, mockup badges.png).
 *
 * Categories match the theme's status tokens (themes.css):
 *   pending  — waiting for someone (--pending)       e.g. pending, created, draft, scheduled, open
 *   progress — work is under way (--progress)        e.g. dispatched, started, enroute, in_progress
 *   complete — done / healthy / on (--complete)      e.g. completed, delivered, paid, active, online
 *   closed   — ended or switched off (--closed)      e.g. canceled, inactive, offline, archived, void
 *   over     — needs attention now (--over)          e.g. failed, overdue, critical, declined
 *   neutral  — anything not listed: a grey tag, never a guess at a colour.
 */
// One category per block; statuses within a block are alphabetical-ish, grouped by meaning.
const CATEGORIES = {
    pending: [
        'pending',
        'waiting',
        'created',
        'scheduled',
        'draft',
        'queued',
        'unassigned',
        'assigned',
        'awaiting',
        'idle',
        'paused',
        'on_break',
        'warning',
        'open',
        'due',
        'new',
        'not_started',
        'planned',
        'ordered',
        'on_hold',
        'pending_approval',
        'approved_pending',
        'backordered',
        'preparing',
        'ready',
        'incomplete',
        'partially_paid',
        'recorded',
        'unmatched',
        'investigating',
        'parked',
        'yellow',
        'orange',
    ],
    progress: [
        'dispatched',
        'started',
        'in_progress',
        'enroute',
        'driver_enroute',
        'in_transit',
        'on_route',
        'driving',
        'picked_up',
        'arrived',
        'arrived_port',
        'customs_cleared',
        'loading',
        'processing',
        'on_duty',
        'moving',
        'out_for_delivery',
        'escalated',
        'in_maintenance',
        'maintenance',
        'inbound',
        'outbound',
        'incoming',
        'outgoing',
        'info',
        'blue',
    ],
    complete: [
        'completed',
        'complete',
        'delivered',
        'success',
        'succeeded',
        'paid',
        'settled',
        'captured',
        'resolved',
        'confirmed',
        'confirm',
        'accepted',
        'acknowledged',
        'approved',
        'published',
        'posted',
        'live',
        'enabled',
        'operational',
        'active',
        'available',
        'online',
        'connected',
        'reimbursed',
        'finished',
        'fulfilled',
        'healthy',
        'in_service',
        'passed',
        'matched',
        'verified',
        'in_stock',
        'green',
    ],
    closed: [
        'cancelled',
        'canceled',
        'closed',
        'offline',
        'recently_offline',
        'long_offline',
        'disconnected',
        'never_connected',
        'disabled',
        'inactive',
        'archived',
        'off_duty',
        'voided',
        'void',
        'refunded',
        'wont_fix',
        'expired',
        'decommissioned',
        'out_of_service',
        'returned',
        'gray',
        'grey',
    ],
    over: [
        'failed',
        'failure',
        'error',
        'declined',
        'rejected',
        'suspended',
        'deleted',
        'overdue',
        'critical',
        'danger',
        'fault',
        'blocked',
        'damaged',
        'lost',
        'disputed',
        'flagged',
        'degraded',
        'late',
        'delayed',
        'out_of_stock',
        'frozen',
        'red',
    ],
};

const CATEGORY_OF = new Map();
for (const [category, statuses] of Object.entries(CATEGORIES)) {
    for (const status of statuses) {
        CATEGORY_OF.set(status, category);
    }
}

/** Normalises a status value the way translation keys are written: lower case, spaces and dashes to underscores. */
export function statusKey(value) {
    return typeof value === 'string'
        ? value
              .trim()
              .toLowerCase()
              .replace(/[\s-]+/g, '_')
        : '';
}

export default function statusCategory(value) {
    return CATEGORY_OF.get(statusKey(value)) ?? 'neutral';
}
