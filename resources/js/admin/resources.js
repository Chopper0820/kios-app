/**
 * Declarative description of each admin content type. ResourcePage renders the
 * list and the edit form from this, so adding a field means one line here.
 *
 * Field types: text, textarea, lines (one item per line -> array), number,
 * datetime, checkbox, select (options from another endpoint), image, email.
 * `bi: true` renders English + Filipino inputs side by side (`name_en`, `name_fil`).
 */
/** Page editor scoped to one custom section ("custom:12"). */
export function sectionResource(module) {
    const id = module.key.slice(7);
    return {
        ...RESOURCES.pages,
        label: module.label_en,
        singular: 'page',
        icon: module.icon,
        query: `?section_id=${id}`,
        fixed: { section_id: Number(id) },
    };
}

export const RESOURCES = {
    announcements: {
        label: 'Announcements', singular: 'announcement', icon: 'megaphone', endpoint: 'announcements',
        columns: [['title_en', 'Title'], ['starts_at', 'Shows from', 'date'], ['ends_at', 'Until', 'date'], ['is_pinned', 'Pinned', 'bool'], ['is_published', 'Published', 'bool']],
        fields: [
            { name: 'title', label: 'Title', type: 'text', bi: true, required: true },
            { name: 'body', label: 'Message', type: 'textarea', bi: true },
            { name: 'image_path', label: 'Image', type: 'image' },
            { name: 'starts_at', label: 'Show from', type: 'datetime', help: 'Leave blank to show right away.' },
            { name: 'ends_at', label: 'Show until', type: 'datetime', help: 'Leave blank to keep showing.' },
            { name: 'is_pinned', label: 'Pin to the home screen ticker', type: 'checkbox' },
            { name: 'is_published', label: 'Published on kiosk', type: 'checkbox', default: true },
        ],
    },
    services: {
        label: 'Services', singular: 'service', icon: 'clipboard', endpoint: 'services',
        columns: [['title_en', 'Service'], ['office.acronym', 'Office'], ['processing_time_en', 'Processing time'], ['is_published', 'Published', 'bool']],
        fields: [
            { name: 'title', label: 'Service name', type: 'text', bi: true, required: true },
            { name: 'office_id', label: 'Office in charge', type: 'select', source: 'offices', optionLabel: (o) => o.acronym ? `${o.acronym} – ${o.name_en}` : o.name_en },
            { name: 'description', label: 'Description', type: 'textarea', bi: true },
            { name: 'who_may_avail', label: 'Who may avail', type: 'text', bi: true },
            { name: 'requirements', label: 'Requirements (one per line)', type: 'lines', bi: true },
            { name: 'steps', label: 'Steps (one per line, in order)', type: 'lines', bi: true },
            { name: 'fee', label: 'Fee', type: 'text', bi: true },
            { name: 'processing_time', label: 'Processing time', type: 'text', bi: true },
            { name: 'online_url', label: 'Online link (optional)', type: 'url', help: 'Website where visitors can apply or track this request. The kiosk shows it as a QR code for their phone.' },
            { name: 'online_label', label: 'Online link title', type: 'text', bi: true, help: 'e.g. "Request or track your CAV online". Leave blank for "Apply or track online".' },
            { name: 'sort_order', label: 'Display order', type: 'number' },
            { name: 'is_published', label: 'Published on kiosk', type: 'checkbox', default: true },
        ],
    },
    offices: {
        label: 'Offices', singular: 'office', icon: 'building', endpoint: 'offices',
        columns: [['acronym', 'Code'], ['name_en', 'Name'], ['location', 'Location'], ['is_published', 'Published', 'bool']],
        fields: [
            { name: 'name', label: 'Office name', type: 'text', bi: true, required: true },
            { name: 'acronym', label: 'Short code (e.g. HRDD)', type: 'text' },
            { name: 'description', label: 'What this office does', type: 'textarea', bi: true },
            { name: 'location', label: 'Location (floor / room)', type: 'text' },
            { name: 'office_hours', label: 'Office hours', type: 'text' },
            { name: 'contact_person', label: 'Contact person', type: 'text' },
            { name: 'phone', label: 'Phone', type: 'text' },
            { name: 'email', label: 'Email', type: 'email' },
            { name: 'sort_order', label: 'Display order', type: 'number' },
            { name: 'is_published', label: 'Published on kiosk', type: 'checkbox', default: true },
        ],
    },
    events: {
        label: 'Events', singular: 'event', icon: 'calendar', endpoint: 'events', panel: 'calendar',
        // Events copied from Google Calendar are changed there.
        notice: (r) => r?.source === 'google' ? 'This event comes from Google Calendar. Change or delete it in Google Calendar; the kiosk updates within 15 minutes.' : null,
        columns: [['title_en', 'Event'], ['starts_at', 'Starts', 'datetime'], ['venue', 'Venue'], ['source', 'From', 'source'], ['is_published', 'Published', 'bool']],
        fields: [
            { name: 'title', label: 'Title', type: 'text', bi: true, required: true },
            { name: 'starts_at', label: 'Starts', type: 'datetime', required: true },
            { name: 'ends_at', label: 'Ends', type: 'datetime' },
            { name: 'venue', label: 'Venue', type: 'text' },
            { name: 'description', label: 'Description', type: 'textarea', bi: true },
            { name: 'image_path', label: 'Image', type: 'image' },
            { name: 'is_published', label: 'Published on kiosk', type: 'checkbox', default: true },
        ],
    },
    faqs: {
        label: 'FAQs', singular: 'question', icon: 'question', endpoint: 'faqs',
        columns: [['question_en', 'Question'], ['category.name_en', 'Category'], ['is_published', 'Published', 'bool']],
        fields: [
            { name: 'question', label: 'Question', type: 'text', bi: true, required: true },
            { name: 'answer', label: 'Answer', type: 'textarea', bi: true, required: true },
            { name: 'category_id', label: 'Category', type: 'select', source: 'categories', optionLabel: (c) => c.name_en },
            { name: 'sort_order', label: 'Display order', type: 'number' },
            { name: 'is_published', label: 'Published on kiosk', type: 'checkbox', default: true },
        ],
    },
    pages: {
        label: 'About pages', singular: 'page', icon: 'info', endpoint: 'pages',
        columns: [['title_en', 'Title'], ['category.name_en', 'Category'], ['is_published', 'Published', 'bool']],
        fields: [
            { name: 'title', label: 'Title', type: 'text', bi: true, required: true },
            { name: 'content', label: 'Content', type: 'textarea', bi: true, rows: 10 },
            { name: 'image_path', label: 'Image', type: 'image' },
            { name: 'online_url', label: 'Online link (optional)', type: 'url', help: 'A website for this page (form download, sign-up, more details). The kiosk shows it as a QR code.' },
            { name: 'online_label', label: 'Online link title', type: 'text', bi: true },
            { name: 'category_id', label: 'Category', type: 'select', source: 'categories', optionLabel: (c) => c.name_en },
            { name: 'sort_order', label: 'Display order', type: 'number' },
            { name: 'is_published', label: 'Published on kiosk', type: 'checkbox', default: true },
        ],
    },
    videos: {
        label: 'Video playlist', singular: 'video', icon: 'play', endpoint: 'videos', always: true,
        columns: [['title_en', 'Title'], ['office.acronym', 'Office'], ['starts_at', 'Plays from', 'datetime'], ['ends_at', 'Until', 'datetime'], ['sort_order', 'Order'], ['is_published', 'Status', 'schedule']],
        fields: [
            { name: 'video_path', label: 'Video file', type: 'video', required: true },
            { name: 'title', label: 'Title', type: 'text', bi: true, required: true, help: 'Shown over the video, e.g. "HRDD 2026 Accomplishments".' },
            { name: 'office_id', label: 'Division / office', type: 'select', source: 'offices', optionLabel: (o) => o.acronym ? `${o.acronym} – ${o.name_en}` : o.name_en },
            { name: 'caption', label: 'Short caption', type: 'text', bi: true },
            { name: 'image_path', label: 'Cover image (optional)', type: 'image', help: 'Shown while the video loads.' },
            { name: 'starts_at', label: 'Play from', type: 'datetime', help: 'Leave blank to start right away.' },
            { name: 'ends_at', label: 'Play until', type: 'datetime', help: 'Leave blank to keep playing.' },
            { name: 'sort_order', label: 'Play order', type: 'number' },
            { name: 'is_published', label: 'Playing on kiosk', type: 'checkbox', default: true },
        ],
    },
    // Organizational structure: units form the chart's boxes, officials fill them.
    orgchart: {
        label: 'Org structure', singular: 'unit', icon: 'orgchart', endpoint: 'org-units', panel: 'orgRows',
        // Picking "Belongs under" puts the unit last among its new siblings and, if they all share a row label, uses it too.
        derive: (name, value, form, { rows, record }) => {
            if (name !== 'parent_id') return null;
            const siblings = rows.filter((r) => String(r.parent_id ?? '') === String(value ?? '') && r.id !== record?.id);
            const patch = { sort_order: siblings.length ? Math.max(...siblings.map((r) => r.sort_order || 0)) + 1 : 1 };
            const labels = [...new Set(siblings.map((r) => r.group_en || ''))];
            if (labels.length === 1 && labels[0] && !String(form.group_en || '').trim()) {
                patch.group_en = labels[0];
                patch.group_fil = siblings[0].group_fil || '';
            }
            return patch;
        },
        intro: 'Offices, divisions and sections on the kiosk\'s organizational chart. Units with no "Belongs under" make the top row (e.g. the Regional Director). Their posts (Unit Head, Section Head, or Superintendent and Assistant Superintendent for an SDO) are added under Officials automatically.',
        columns: [['name_en', 'Unit'], ['acronym', 'Code'], ['parent.name_en', 'Belongs under'], ['group_en', 'Row'], ['sort_order', 'Order'], ['is_published', 'Shown', 'bool']],
        fields: [
            { name: 'name', label: 'Unit name', type: 'text', bi: true, required: true },
            { name: 'acronym', label: 'Short code (e.g. CLMD)', type: 'text' },
            { name: 'parent_id', label: 'Belongs under', type: 'select', source: 'org-units', optionLabel: (u) => u.acronym ? `${u.acronym} – ${u.name_en}` : u.name_en, help: 'Leave blank for the top row (Regional Director, Assistant Regional Director).' },
            { name: 'group', label: 'Row label (optional)', type: 'text', bi: true, help: 'Units under the same office with the same row label are shown together, e.g. "Staff units" or "Functional divisions".' },
            { name: 'sort_order', label: 'Display order', type: 'number', help: 'Filled in when you pick "Belongs under" (last in that group). Lower numbers show first.' },
            { name: 'is_published', label: 'Shown on kiosk', type: 'checkbox', default: true },
        ],
    },
    officials: {
        label: 'Officials', singular: 'official', icon: 'users', endpoint: 'org-officials', module: 'orgchart',
        // Picking the unit puts the person after the people already in it.
        derive: (name, value, form, { rows, record }) => {
            if (name !== 'org_unit_id') return null;
            const inUnit = rows.filter((r) => String(r.org_unit_id) === String(value) && r.id !== record?.id);
            return { sort_order: inUnit.length ? Math.max(...inUnit.map((r) => r.sort_order || 0)) + 1 : 1 };
        },
        intro: 'When a new officer is assigned, edit the name, position and photo here. The first person in a unit is shown as its head. New units, sections and SDOs get their posts here automatically, marked Vacant.',
        columns: [['name', 'Name', 'person'], ['position_en', 'Position'], ['unit.name_en', 'Unit'], ['is_staff', 'Staff', 'bool'], ['sort_order', 'Order'], ['is_published', 'Shown', 'bool']],
        fields: [
            { name: 'name', label: 'Full name (with title, e.g. "Juan D. Cruz, CESO V")', type: 'text', help: 'Leave blank while the post is vacant. The kiosk then shows "To be announced".' },
            { name: 'position', label: 'Position', type: 'text', bi: true },
            { name: 'org_unit_id', label: 'Unit', type: 'select', source: 'org-units', optionLabel: (u) => u.acronym ? `${u.acronym} – ${u.name_en}` : u.name_en, required: true },
            { name: 'is_staff', label: 'Staff member (shown in the smaller staff list under the head, e.g. Computer Programmer II)', type: 'checkbox', default: false },
            { name: 'image_path', label: 'Photo', type: 'image', help: 'A head-and-shoulders photo, ideally square. It is shown in a circle.' },
            { name: 'sort_order', label: 'Display order', type: 'number', help: 'Filled in when you pick the unit (after the people already there). Lowest number first; the first person is the unit head.' },
            { name: 'is_published', label: 'Shown on kiosk', type: 'checkbox', default: true },
        ],
    },
    categories: {
        label: 'Categories', singular: 'category', icon: 'tag', endpoint: 'categories', always: true,
        columns: [['name_en', 'Name'], ['sort_order', 'Order'], ['is_active', 'Active', 'bool']],
        fields: [
            { name: 'name', label: 'Category name', type: 'text', bi: true, required: true },
            { name: 'sort_order', label: 'Display order', type: 'number' },
            { name: 'is_active', label: 'Active', type: 'checkbox', default: true },
        ],
    },
    kiosks: {
        label: 'Kiosk devices', singular: 'kiosk', icon: 'monitor', endpoint: 'kiosks', adminOnly: true,
        columns: [['name', 'Name'], ['kiosk_code', 'Kiosk code'], ['location', 'Location'], ['video_placement', 'Videos play on', 'placement'], ['status', 'Status'], ['last_seen_at', 'Last seen', 'datetime'], ['kiosk_code', 'Open', 'kioskLink']],
        fields: [
            { name: 'name', label: 'Name', type: 'text', required: true },
            { name: 'kiosk_code', label: 'Kiosk code', type: 'text', required: true, help: 'Letters, numbers and dashes. The kiosk opens at /kiosk/<code>.' },
            { name: 'location', label: 'Location', type: 'text' },
            {
                name: 'video_placement', label: 'Videos play on', type: 'select', default: 'kiosk', required: true,
                options: [
                    ['kiosk', 'Touchscreen only'],
                    ['display', 'Second screen only (touchscreen keeps the large buttons)'],
                    ['both', 'Both screens'],
                ],
                help: 'The second screen is a TV or monitor that opens /display/<code>. Changes reach the screens within 30 seconds.',
            },
            { name: 'status', label: 'Status', type: 'select', options: [['active', 'Active'], ['inactive', 'Turned off']], default: 'active', required: true },
        ],
    },
    users: {
        label: 'Staff accounts', singular: 'account', icon: 'users', endpoint: 'users', adminOnly: true,
        columns: [['name', 'Name'], ['email', 'Email'], ['role', 'Role', 'role'], ['is_active', 'Active', 'bool']],
        fields: [
            { name: 'name', label: 'Full name', type: 'text', required: true },
            { name: 'email', label: 'Email', type: 'email', required: true },
            { name: 'role', label: 'Role', type: 'select', options: [['content_editor', 'Content editor – manages kiosk content'], ['org_admin', 'Administrator – also manages settings, kiosks and accounts']], default: 'content_editor', required: true },
            { name: 'password', label: 'Password', type: 'password', help: 'At least 10 characters. Leave blank to keep the current password.' },
            { name: 'is_active', label: 'Account active', type: 'checkbox', default: true },
        ],
    },
};
