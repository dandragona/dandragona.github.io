### Requirement: One dark theme

Every page SHALL use the same dark theme: deep plum with the violet-to-red accent. Colors are defined once, in `src/styles/global.css`.

#### Scenario: System set to light
- **WHEN** a user whose system prefers light opens any page
- **THEN** the page is dark, and offers no theme control

### Requirement: Post figures keep their own colors

#### Scenario: Figure in a post
- **WHEN** a user reads a post
- **THEN** each figure sits on a `#d5bbb1` panel, with the colors it was drawn with
