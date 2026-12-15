import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AboutSection } from './sections/about-section';
import { ContactSection } from './sections/contact-section';
import { FeaturesSection } from './sections/features-section';
import { HeroSection } from './sections/hero-section';
import { HowItWorksSection } from './sections/how-it-works-section';

/**
 * Public home page. Each section is its own small component.
 * TODO(content): all texts are placeholders written for the project; have them validated by the team.
 */
@Component({
  selector: 'app-landing-page',
  imports: [HeroSection, AboutSection, FeaturesSection, HowItWorksSection, ContactSection],
  template: `
    <app-hero-section />
    <app-about-section />
    <app-features-section />
    <app-how-it-works-section />
    <app-contact-section />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingPage {}
