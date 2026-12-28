### Requirement: Homepage stays simple

The homepage SHALL show only the name, the role, and links to Blog and Links, over the backdrop. It MUST NOT describe work or projects.

#### Scenario: Homepage content
- **WHEN** a user loads `/`
- **THEN** the page shows "Daniel Mandragona", "Machine Learning Engineer", a Blog link, a Links link, the theme toggle, and the live state equation

### Requirement: Content works before and without the backdrop

The name and links SHALL be plain HTML that does not depend on the backdrop script.

#### Scenario: Links before the script runs
- **WHEN** the page has painted but the backdrop script has not run
- **THEN** the name is readable and both links work

### Requirement: Backdrop has no 3D library

The backdrop SHALL be drawn on a 2D canvas by `src/scripts/bloch-field.js`, with no runtime dependencies.

#### Scenario: No Three.js
- **WHEN** inspecting `package.json`
- **THEN** it lists neither `three` nor any `@react-three` package

### Requirement: The state arrow follows the cursor

The state arrow SHALL point to the place on the sphere under the cursor, or to the nearest point on the rim when the cursor is outside the sphere.

#### Scenario: Cursor on the page
- **WHEN** the user moves the cursor
- **THEN** the arrow, the lit part of the sphere, the light on the name, and the state equation all follow it

#### Scenario: No cursor
- **WHEN** the cursor leaves the page, or the device has none
- **THEN** the state precesses around the vertical axis

### Requirement: Clicking measures the state

A click on the homepage outside links and buttons SHALL collapse the state to |0⟩ or |1⟩.

#### Scenario: Outcome probabilities
- **WHEN** the state has polar angle θ and the user clicks
- **THEN** the result is |0⟩ with probability cos²(θ/2), and |1⟩ otherwise

### Requirement: The backdrop never competes with reading

#### Scenario: Strength by page
- **WHEN** the user opens the homepage, a list page (`/blog`, `/links`), or a post
- **THEN** the backdrop is at full strength, faint, or absent, in that order

#### Scenario: Reduced motion
- **WHEN** the system asks for reduced motion
- **THEN** the backdrop draws one still frame and does not follow the cursor
