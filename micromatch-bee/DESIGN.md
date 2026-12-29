# Design

## MicroMatch Bee

- Idea: a big job is a quilt that several people sew.
- Structure: the page is the quilt on a table. There are no stacked sections. Opening a patch draws the quilt in and unfolds a white sheet with the text.
- Unit: one patch is one piece of work. Its width follows its minutes.
- States: chalk outline (drafted), pinned (out with someone), loose and slightly crooked (back), flat with a running stitch (approved). Each state is also written in words on the label.
- Motion: things settle like cloth. Loose patches keep a slow shadow. The button itself stays still, so it is easy to click.
- Colors: weld yellow `#F4BE4F`, indigo ink `#1C1F3B`, madder `#E8484F`, white. Taken from MicroMatch.
- Type: Bricolage Grotesque for headings, Host Grotesk for text.
- The patterns are real quilt blocks from MicroMatch (`bee/js/quilt.js`).

## The Welcome Table

- Idea: the supper's blue door, with notes pinned to it. The guide in the sample job mentions the door, the yellow apron and the notes.
- Unit: a tear-off tab on a flyer. Each tab is one piece of work and swings when picked.
- The door is rendered in Blender from `art/door.py`.
- Words: the quilt is what you see, never what you have to read. Labels say share, came back and approve. No web addresses, agent names or model settings show unless someone asks for them.
