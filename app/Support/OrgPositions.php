<?php

namespace App\Support;

use App\Models\OrgOfficial;
use App\Models\OrgUnit;

/**
 * The posts a new chart unit starts with, so nobody has to add them by hand:
 * a section gets a Section Head, a unit a Unit Head, a Schools Division Office its
 * Superintendent and Assistant Superintendent. They are created vacant (no name);
 * the admin fills in the person later under Officials.
 */
class OrgPositions
{
    /** @return list<array{0:string,1:string}> [English, Filipino] titles, head first. */
    public static function for(OrgUnit $unit): array
    {
        if (! $unit->parent_id) {
            return []; // Leadership is entered by hand.
        }

        $name = trim($unit->name_en);
        $parent = (string) OrgUnit::query()->whereKey($unit->parent_id)->value('name_en');

        return match (true) {
            preg_match('/^SDO\b|schools division office$/i', $name) === 1,
            preg_match('/schools division offices/i', $parent) === 1 => [
                ['Schools Division Superintendent', 'Tagapamanihala ng Sangay ng mga Paaralan'],
                ['Assistant Schools Division Superintendent', 'Katuwang na Tagapamanihala ng Sangay ng mga Paaralan'],
            ],
            preg_match('/\bsection$/i', $name) === 1 => [['Section Head', 'Puno ng Seksyon']],
            preg_match('/\bunit$/i', $name) === 1 => [['Unit Head', 'Puno ng Yunit']],
            preg_match('/\bdepartment$/i', $name) === 1 => [['Department Head', 'Puno ng Departamento']],
            preg_match('/\bdivision$/i', $name) === 1 => [['Division Chief', 'Hepe ng Dibisyon']],
            default => [],
        };
    }

    /** Add the unit's posts as vacancies, unless it already has people. Returns how many were added. */
    public static function fill(OrgUnit $unit): int
    {
        if ($unit->officials()->exists()) {
            return 0;
        }
        $posts = self::for($unit);
        foreach ($posts as $i => [$en, $fil]) {
            OrgOfficial::create([
                'org_unit_id' => $unit->id, 'name' => null, 'position_en' => $en, 'position_fil' => $fil,
                'sort_order' => $i + 1, 'is_published' => true,
            ]);
        }

        return count($posts);
    }
}
