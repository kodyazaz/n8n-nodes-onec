# Changelog

## 1.0.0

### Changed
- The license is now MIT.

### Breaking
- Operations now run once per input item. Previously only the first item was used. Turn on **Execute Once** to keep the old behaviour.
- The interface is in English. Operation and parameter values are unchanged, so existing workflows keep their settings.
- Failed POST requests are no longer retried.

### Fixed
- Errors now include the explanation returned by 1C, also with Continue On Fail.
- Watch Metadata Changes reported every object as new on the first change and could miss removals.
- Watch New Documents read only the first page and sent dates with milliseconds and a UTC marker.
- Object names containing digits or underscores were rejected when typed by path.
- Results are linked to their input items.
- The 1C setup guide told you to register the POST handler on a path the node does not call.
