<?php

namespace Database\Seeders;

use App\Models\Organization;
use App\Models\Page;
use Illuminate\Database\Seeder;

/**
 * DepEd Vision, Mission, Core Values and Mandate for the "About" section.
 * Safe to re-run: pages are matched by English title and updated in place.
 *   php artisan db:seed --class=DepedAboutPagesSeeder
 */
class DepedAboutPagesSeeder extends Seeder
{
    public function run(): void
    {
        $org = Organization::where('slug', 'deped-mimaropa')->first();
        if (! $org) {
            return;
        }

        app()->instance('currentTenant', $org);

        // Replace the placeholder page from the first demo seed.
        Page::where('title_en', 'Mission and Vision')->delete();

        $pages = [
            [
                'title_en' => 'The DepEd Vision',
                'title_fil' => 'Ang Bisyon ng DepEd',
                'content_en' => <<<'TXT'
We dream of Filipinos
who passionately love their country
and whose values and competencies
enable them to realize their full potential
and contribute meaningfully to building the nation.

As a learner-centered public institution,
the Department of Education
continuously improves itself
to better serve its stakeholders.
TXT,
            ],
            [
                'title_en' => 'The DepEd Mission',
                'title_fil' => 'Ang Misyon ng DepEd',
                'content_en' => <<<'TXT'
To protect and promote the right of every Filipino to quality, equitable, culture-based, and complete basic education where:

Students learn in a child-friendly, gender-sensitive, safe, and motivating environment.

Teachers facilitate learning and constantly nurture every learner.

Administrators and staff, as stewards of the institution, ensure an enabling and supportive environment for effective learning to happen.

Family, community, and other stakeholders are actively engaged and share responsibility for developing life-long learners.
TXT,
            ],
            [
                'title_en' => 'Our Core Values',
                'title_fil' => 'Ang Aming mga Pangunahing Pagpapahalaga',
                'content_en' => "Maka-Diyos\nMaka-tao\nMakakalikasan\nMakabansa",
            ],
            [
                'title_en' => 'Our Mandate',
                'title_fil' => 'Ang Aming Mandato',
                'content_en' => <<<'TXT'
The Department of Education was established through the Education Decree of 1863 as the Superior Commission of Primary Instruction under a Chairman. The Education agency underwent many reorganization efforts in the 20th century in order to better define its purpose vis a vis the changing administrations and charters. The present day Department of Education was eventually mandated through Republic Act 9155, otherwise known as the Governance of Basic Education act of 2001 which establishes the mandate of this agency.

The Department of Education (DepEd) formulates, implements, and coordinates policies, plans, programs and projects in the areas of formal and non-formal basic education. It supervises all elementary and secondary education institutions, including alternative learning systems, both public and private; and provides for the establishment and maintenance of a complete, adequate, and integrated system of basic education relevant to the goals of national development.
TXT,
            ],
        ];

        foreach ($pages as $i => $page) {
            Page::updateOrCreate(
                ['title_en' => $page['title_en']],
                $page + ['sort_order' => $i + 1, 'is_published' => true],
            );
        }

        $org->bumpContentVersion();
        app()->forgetInstance('currentTenant');
    }
}
