<?php

namespace Database\Seeders;

use App\Models\Organization;
use App\Models\OrgOfficial;
use App\Models\OrgUnit;
use App\Support\OrgPositions;
use Illuminate\Database\Seeder;

/**
 * Starting organizational structure for DepEd MIMAROPA (Regional Office).
 * Names were read from a photo of the published chart: CHECK SPELLING and add photos
 * in Admin → Officials before go-live. Section heads are left for the office to fill in.
 * Runs only when the organization has no chart yet, so admin edits are never overwritten.
 *   php artisan db:seed --class=DepedOrgChartSeeder
 */
class DepedOrgChartSeeder extends Seeder
{
    public function run(): void
    {
        $org = Organization::where('slug', 'deped-mimaropa')->first();
        if (! $org) {
            return;
        }
        app()->instance('currentTenant', $org);

        if (OrgUnit::query()->exists()) {
            app()->forgetInstance('currentTenant');

            return;
        }

        $order = 0;
        $unit = function (string $name, ?string $acronym = null, ?OrgUnit $parent = null, ?string $group = null, ?string $nameFil = null) use (&$order) {
            return OrgUnit::create([
                'parent_id' => $parent?->id, 'name_en' => $name, 'name_fil' => $nameFil, 'acronym' => $acronym,
                'group_en' => $group, 'sort_order' => ++$order, 'is_published' => true,
            ]);
        };
        $person = fn (OrgUnit $u, string $name, string $position) => OrgOfficial::create([
            'org_unit_id' => $u->id, 'name' => $name, 'position_en' => $position, 'sort_order' => 1, 'is_published' => true,
        ]);

        // Leadership row
        $ord = $unit('Office of the Regional Director', 'ORD', null, null, 'Tanggapan ng Panrehiyong Direktor');
        $person($ord, 'Benjamin D. Paragas, CESO V', 'Director IV, Regional Director');
        $oard = $unit('Office of the Assistant Regional Director', 'OARD', null, null, 'Tanggapan ng Katuwang na Panrehiyong Direktor');
        $person($oard, 'Ruth L. Fuentes, CESO V', 'Officer-in-Charge, Office of the Assistant Regional Director');

        // Staff units under the Regional Director
        foreach ([['Legal Unit', 'Legal'], ['Information and Communications Technology Unit', 'ICT'], ['Public Affairs Unit', 'PAU']] as [$name, $code]) {
            $unit($name, $code, $ord, 'Staff units')->update(['group_layout' => 'side']);
        }

        // Functional divisions, with their sections
        $divisions = [
            ['Curriculum and Learning Management Division', 'CLMD', 'Marilou M. Musa', 'Chief Education Supervisor', []],
            ['Education Support Services Division', 'ESSD', 'Esmeraldo G. Lalo', 'Chief Education Supervisor',
                ['Special Programs and Projects Section', 'Health and Nutrition Section', 'Education Facilities Section']],
            ['Policy, Planning and Research Division', 'PPRD', 'Amalyn M. Ferrerto, PhD', 'Officer-in-Charge', []],
            ['Quality Assurance Division', 'QAD', 'Gloria M. Cruz', 'Chief Education Supervisor', []],
            ['Field Technical Assistance Division', 'FTAD', 'Charity A. Capunitan', 'Chief Education Supervisor', []],
            ['Human Resource Development Division', 'HRDD', 'Florinda M. Dumanagas', 'Chief Education Supervisor', []],
            ['Administrative Services Division', 'ADM', 'Ruth L. Fuentes, CESO V', 'Chief Administrative Officer',
                ['Personnel Section', 'Asset Management Section', 'Cash Section', 'Records Section', 'General Services Section']],
            ['Finance Division', 'Finance', 'Argie B.C. Damigo', 'Chief Administrative Officer', ['Budget Section', 'Accounting Section']],
        ];
        foreach ($divisions as [$name, $code, $head, $position, $sections]) {
            $div = $unit($name, $code, $ord, 'Functional divisions');
            $person($div, $head, $position);
            foreach ($sections as $section) {
                $unit($section, null, $div);
            }
        }

        // Field offices
        $sdo = $unit('Schools Division Offices', 'SDO', $ord, 'Field offices');
        foreach (['Calapan City', 'Marinduque', 'Occidental Mindoro', 'Oriental Mindoro', 'Palawan', 'Puerto Princesa City', 'Romblon'] as $place) {
            $unit("SDO $place", null, $sdo);
        }

        // Vacant posts (Unit Head, Section Head, SDS and ASDS) for every unit still without people.
        OrgUnit::query()->each(fn (OrgUnit $u) => OrgPositions::fill($u));

        $org->bumpContentVersion();
        app()->forgetInstance('currentTenant');
    }
}
