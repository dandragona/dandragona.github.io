### Requirement: Light and dark themes

Every page SHALL have a light theme based on blush (`#d5bbb1`) and a dark theme based on deep plum, both with the violet-to-red accent. Colors are defined once, in `src/styles/global.css`.

#### Scenario: First visit
- **WHEN** a user has never used the theme toggle
- **THEN** the page uses the system setting, and follows it if it changes

#### Scenario: Saved choice
- **WHEN** a user has used the theme toggle
- **THEN** every page uses that choice from the first paint

### Requirement: Post figures keep their own colors

Figures in posts SHALL look the same in both themes.

#### Scenario: Figure in the dark theme
- **WHEN** a post is read in the dark theme
- **THEN** each figure sits on a `#d5bbb1` panel, with its colors unchanged
