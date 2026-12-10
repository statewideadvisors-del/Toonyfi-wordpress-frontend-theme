# Staging and WordPress Synchronization Protocol

The staging site and final WordPress theme use the same preserved frontend bundle.

## Editing workflow

1. Make or request a change against the staging bundle.
2. Record the change, affected route, assets, CSS/modules, and reason.
3. Increment the release identifier in `SOURCE-RELEASE.json`.
4. Publish the staging preview.
5. Run visual and interaction checks.
6. Package the exact same bundle inside the WordPress theme.
7. Compare staging and WordPress output before release.

The WordPress PHP layer may rewrite URLs and expose backend adapters, but it must not redesign or silently replace the source markup, styles, scripts, or assets.

## Traceability requirement

Every production theme ZIP must identify the staging release it was built from. If a visual change cannot be associated with a release identifier and affected source files, it is not considered ready for packaging.
