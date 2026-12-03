<?php

namespace Tests\Feature;

use Tests\TestCase;

/** Maanet Gardens is real client work: featured, linked to the live demo, and never called launched. */
class ClientWorkTest extends TestCase
{
    public function test_the_home_page_features_the_client_work_with_its_screenshots(): void
    {
        $work = config('portfolio.client_work');

        $this->get('/')->assertOk()->assertInertia(fn ($page) => $page
            ->where('portfolio.client_work.title', 'Maanet Gardens')
            ->where('portfolio.client_work.status', 'Live demo'));

        foreach ($work['images'] as $image) {
            $this->assertFileExists(public_path(ltrim($image, '/')));
        }
        $this->assertStringStartsWith('https://', $work['url']);
    }

    public function test_it_is_described_as_a_demo_and_not_as_a_launched_site(): void
    {
        $text = strtolower(json_encode(config('portfolio.client_work')).json_encode(collect(config('portfolio.projects'))->firstWhere('title', 'Maanet Gardens')));

        $this->assertStringContainsString('demo', $text);
        foreach (['launched', 'in production', 'taking payments', 'processing payments'] as $claim) {
            $this->assertStringNotContainsString($claim, $text);
        }
    }

    public function test_it_is_kept_apart_from_the_fictional_demos_and_leads_the_recruiter_page(): void
    {
        $this->assertNotContains('Maanet Gardens', array_column(config('portfolio.demos'), 'title'));
        $this->assertSame('Maanet Gardens', config('portfolio.projects.0.title'));
        $this->get('/hire')->assertOk()->assertInertia(fn ($page) => $page->where('portfolio.projects.0.title', 'Maanet Gardens'));
    }
}
