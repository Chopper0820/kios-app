<?php

namespace Database\Seeders;

use App\Models\Announcement;
use App\Models\Event;
use App\Models\Faq;
use App\Models\Kiosk;
use App\Models\Office;
use App\Models\Organization;
use App\Models\Page;
use App\Models\Service;
use App\Models\User;
use App\Support\Modules;
use Illuminate\Database\Seeder;

/**
 * Demo data. All DepEd office/service text below is SAMPLE content to show the layout;
 * replace it with your office's official Citizen's Charter in the admin panel.
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->depedMimaropa();
        $this->sampleCompany();
    }

    private function depedMimaropa(): void
    {
        $org = $this->organization([
            'slug' => 'deped-mimaropa',
            'name' => 'Department of Education – MIMAROPA Region',
            'short_name' => 'DepEd MIMAROPA',
            'tagline' => 'Regional Office',
            'primary_color' => '#0B3B8C',
            'secondary_color' => '#F2B705',
        ], [
            'welcome_en' => 'Welcome! How can we help you today?',
            'welcome_fil' => 'Maligayang pagdating! Paano po kami makatutulong?',
            'modules' => Modules::merge([
                ['key' => 'announcements', 'enabled' => true],
                ['key' => 'services', 'enabled' => true, 'label_en' => "Citizen's Charter Services", 'label_fil' => 'Mga Serbisyo'],
                ['key' => 'offices', 'enabled' => true, 'label_en' => 'Divisions & Offices', 'label_fil' => 'Mga Dibisyon at Tanggapan'],
                ['key' => 'events', 'enabled' => true],
                ['key' => 'faqs', 'enabled' => true],
                ['key' => 'pages', 'enabled' => true, 'label_en' => 'About DepEd MIMAROPA', 'label_fil' => 'Tungkol sa Amin'],
            ]),
        ]);

        $this->user($org, 'admin@deped-mimaropa.test', 'DepEd MIMAROPA Administrator', 'org_admin');
        $this->user($org, 'editor@deped-mimaropa.test', 'Content Editor', 'content_editor');
        $this->kiosk($org, 'DEPED-MIMAROPA-LOBBY', 'Main Lobby Kiosk', 'Ground floor, main entrance');

        app()->instance('currentTenant', $org);

        $offices = collect([
            ['ORD', 'Office of the Regional Director', 'Opisina ng Panrehiyong Direktor', 'Overall management and supervision of the region.'],
            ['ADM', 'Administrative Division – Records Section', 'Dibisyong Administratibo – Seksyon ng Rekord', 'Receiving and releasing of documents, certifications and authentication.'],
            ['HRDD', 'Human Resource Development Division', 'Dibisyon ng Pagpapaunlad ng Yamang-Tao', 'Training and professional development of personnel.'],
            ['CLMD', 'Curriculum and Learning Management Division', 'Dibisyon ng Kurikulum at Pamamahala ng Pagkatuto', 'Curriculum implementation and learning resources.'],
            ['QAD', 'Quality Assurance Division', 'Dibisyon ng Katiyakan sa Kalidad', 'Private school permits, recognition and quality assurance.'],
            ['FIN', 'Finance Division', 'Dibisyon ng Pananalapi', 'Budget, accounting and payments.'],
            ['LEG', 'Legal Unit', 'Yunit Legal', 'Legal assistance, complaints and administrative cases.'],
        ])->mapWithKeys(fn ($o, $i) => [$o[0] => Office::create([
            'acronym' => $o[0], 'name_en' => $o[1], 'name_fil' => $o[2], 'description_en' => $o[3],
            'location' => 'Regional Office – update floor/room', 'office_hours' => 'Mon–Fri, 8:00 AM – 5:00 PM',
            'sort_order' => $i, 'is_published' => true,
        ])]);

        $services = [
            ['ADM', 'Authentication of School Records (CAV)', 'Pagpapatunay ng mga Rekord sa Paaralan (CAV)',
                'Certification, Authentication and Verification of school records for local or foreign use.',
                ['Request letter or accomplished request form', 'Original and photocopy of the school record (Form 137/138, diploma)', 'Valid government-issued ID', 'Authorization letter and ID of representative, if applicable'],
                ['Get a queue number at the Records Section', 'Submit requirements for evaluation', 'Pay the fee, if any, at the Cashier', 'Return on the release date shown on your claim stub'],
                'Sample: see official schedule of fees', 'Sample: 3 working days'],
            ['ADM', 'Request for Certificate of Employment', 'Kahilingan para sa Sertipiko ng Pagtatrabaho',
                'Issued to current and former Regional Office personnel.',
                ['Accomplished request form', 'Valid ID'],
                ['Submit the request form at the Records Section', 'Wait for verification of records', 'Claim the certificate on the release date'],
                'None', 'Sample: 1 working day'],
            ['HRDD', 'Request for Service Record', 'Kahilingan para sa Service Record',
                'Official record of government service for personnel of the Regional Office.',
                ['Accomplished request form', 'Valid ID', 'Authorization letter if requested by a representative'],
                ['Submit the request at the Records Section', 'HR verifies the records', 'Claim the Service Record'],
                'None', 'Sample: 3 working days'],
            ['QAD', 'Application for Government Permit (Private Schools)', 'Aplikasyon para sa Permit ng Pamahalaan (Pribadong Paaralan)',
                'For private schools applying to open or operate a new program or level.',
                ['Letter of intent', 'Complete documentary requirements per the current DepEd Order', 'Proof of payment of filing fee'],
                ['Submit the application to the Schools Division Office', 'Division endorses to the Regional Office', 'Ocular inspection', 'Release of approval or deficiency notice'],
                'Sample: per DepEd Order', 'Sample: per DepEd Order'],
            ['LEG', 'Filing of Complaints', 'Paghahain ng Reklamo',
                'Complaints against personnel or schools under the jurisdiction of the region.',
                ['Written and sworn complaint', 'Supporting documents or evidence', 'Valid ID of complainant'],
                ['Submit the complaint at the Records Section', 'Legal Unit evaluates the complaint', 'You will be notified of the action taken'],
                'None', 'Varies depending on the case'],
        ];

        foreach ($services as $i => [$office, $en, $fil, $desc, $reqs, $steps, $fee, $time]) {
            Service::create([
                'office_id' => $offices[$office]->id, 'title_en' => $en, 'title_fil' => $fil,
                'description_en' => $desc, 'who_may_avail_en' => 'Public / DepEd personnel',
                'requirements_en' => $reqs, 'steps_en' => $steps, 'fee_en' => $fee, 'processing_time_en' => $time,
                'sort_order' => $i, 'is_published' => true,
            ]);
        }

        Announcement::create([
            'title_en' => 'Welcome to the DepEd MIMAROPA Information Kiosk',
            'title_fil' => 'Maligayang pagdating sa Information Kiosk ng DepEd MIMAROPA',
            'body_en' => 'Use this kiosk to find services, requirements, offices and the latest announcements. This is sample content — update it in the admin panel.',
            'body_fil' => 'Gamitin ang kiosk na ito upang mahanap ang mga serbisyo, requirements, tanggapan at mga bagong anunsyo.',
            'is_pinned' => true, 'is_published' => true,
        ]);
        Announcement::create([
            'title_en' => 'Office hours',
            'body_en' => 'The Regional Office is open Monday to Friday, 8:00 AM to 5:00 PM, except holidays.',
            'is_published' => true,
        ]);

        Event::create([
            'title_en' => 'Sample: Regional Training Workshop', 'venue' => 'Regional Office Conference Room',
            'description_en' => 'Sample event. Replace with your actual schedule.',
            'starts_at' => now()->addDays(7)->setTime(8, 0), 'ends_at' => now()->addDays(8)->setTime(17, 0),
            'is_published' => true,
        ]);

        Faq::create(['question_en' => 'Where do I submit documents?', 'question_fil' => 'Saan ako magpapasa ng mga dokumento?',
            'answer_en' => 'All incoming documents are received at the Records Section of the Administrative Division.',
            'answer_fil' => 'Lahat ng papasok na dokumento ay tinatanggap sa Records Section ng Administrative Division.',
            'sort_order' => 1, 'is_published' => true]);
        Faq::create(['question_en' => 'Can someone else claim my documents?',
            'answer_en' => 'Yes, with an authorization letter and valid IDs of both you and your representative.',
            'sort_order' => 2, 'is_published' => true]);

        app()->forgetInstance('currentTenant');

        $this->call(DepedAboutPagesSeeder::class);
        $this->call(DepedOrgChartSeeder::class);
    }

    /** A private company configured differently, to show the kiosk adapts. */
    private function sampleCompany(): void
    {
        $org = $this->organization([
            'slug' => 'sample-media',
            'name' => 'Sample Media Network',
            'short_name' => 'Sample Media',
            'tagline' => 'Visitor Information',
            'primary_color' => '#5B1A8C',
            'secondary_color' => '#E8B931',
        ], [
            'welcome_en' => 'Welcome to our studios!',
            'modules' => Modules::merge([
                ['key' => 'events', 'enabled' => true, 'label_en' => 'Program Schedule', 'label_fil' => 'Iskedyul ng Programa'],
                ['key' => 'announcements', 'enabled' => true, 'label_en' => 'News', 'label_fil' => 'Balita'],
                ['key' => 'offices', 'enabled' => true, 'label_en' => 'Departments', 'label_fil' => 'Mga Departamento'],
                ['key' => 'pages', 'enabled' => true, 'label_en' => 'About the Network'],
                ['key' => 'faqs', 'enabled' => true, 'label_en' => 'Visitor FAQs'],
                ['key' => 'services', 'enabled' => false],
            ]),
        ]);

        $this->user($org, 'admin@sample-media.test', 'Sample Media Administrator', 'org_admin');
        $this->kiosk($org, 'SAMPLE-MEDIA-LOBBY', 'Studio Lobby Kiosk', 'Reception');

        app()->instance('currentTenant', $org);
        Office::create(['name_en' => 'Studio Tours & Guest Relations', 'location' => 'Reception', 'office_hours' => 'Daily, 9:00 AM – 4:00 PM', 'is_published' => true]);
        Event::create(['title_en' => 'Morning Show (Live)', 'venue' => 'Studio A', 'starts_at' => now()->addDay()->setTime(6, 0), 'ends_at' => now()->addDay()->setTime(8, 0), 'is_published' => true]);
        Announcement::create(['title_en' => 'Studio audience slots are open', 'body_en' => 'Ask Guest Relations to join a live taping.', 'is_published' => true]);
        Faq::create(['question_en' => 'Can I watch a live show?', 'answer_en' => 'Yes, register at Guest Relations at least one day ahead.', 'is_published' => true]);
        app()->forgetInstance('currentTenant');
    }

    private function organization(array $attrs, array $settings): Organization
    {
        $org = Organization::updateOrCreate(['slug' => $attrs['slug']], $attrs + ['status' => 'active']);
        $org->settings()->updateOrCreate([], $settings + [
            'default_language' => 'en', 'enabled_languages' => ['en', 'fil'], 'idle_timeout_seconds' => 90,
        ]);

        return $org;
    }

    private function user(Organization $org, string $email, string $name, string $role): void
    {
        // Development-only credentials. Change the password after first login.
        User::updateOrCreate(['email' => $email], [
            'tenant_id' => $org->id, 'name' => $name, 'role' => $role, 'is_active' => true,
            'password' => 'ChangeMe-2026!',
        ]);
    }

    private function kiosk(Organization $org, string $code, string $name, string $location): void
    {
        Kiosk::withoutGlobalScopes()->firstOrNew(['kiosk_code' => $code])
            ->forceFill(['tenant_id' => $org->id, 'name' => $name, 'location' => $location, 'status' => 'active'])
            ->save();
    }
}
