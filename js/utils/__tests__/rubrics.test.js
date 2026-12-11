global._ = msg => msg;
global.last = arr => arr[arr.length - 1];

const { analyzeProject, PALS } = require("../../rubrics.js");

const block = name => ({ name, connections: [null, 2], trash: false });

test("three forward blocks count the turtle palette once", () => {
    const activity = {
        blocks: { blockList: [block("forward"), block("forward"), block("forward")] }
    };
    const scores = analyzeProject(activity);
    expect(scores[PALS.indexOf("turtlep")]).toBe(8);
});
