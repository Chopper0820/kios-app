<?php

namespace Tests\Feature;

use Tests\TestCase;

class ExampleTest extends TestCase
{
    public function test_the_react_app_shell_is_served(): void
    {
        $this->get('/')->assertRedirect('/admin');
        $this->get('/admin')->assertOk()->assertSee('id="root"', false);
        $this->get('/kiosk/ANY-CODE')->assertOk();
    }
}
