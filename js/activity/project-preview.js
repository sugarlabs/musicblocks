/* global PALETTEFILLCOLORS, PALETTESTROKECOLORS, platformColor, safeSVG */

class ProjectPreview {
    constructor(protoBlockDict) {
        this.protoBlockDict = protoBlockDict;
    }

    render(projectData, container) {
        if (!Array.isArray(projectData)) {
            throw new Error("Invalid historical project data");
        }

        this.blockMap = new Map(projectData.map(entry => [entry[0], entry]));

        this.stackSizeCache = new Map();

        const blocks = projectData
            .filter(entry => {
                const name = Array.isArray(entry[1]) ? entry[1][0] : entry[1];

                return name !== "hidden";
            })
            .map(entry => this.generateArtwork(entry))
            .filter(Boolean);

        if (blocks.length === 0) {
            throw new Error("No blocks available to preview");
        }

        const minX = Math.min(...blocks.map(block => block.x));
        const minY = Math.min(...blocks.map(block => block.y));

        const preview = document.createElement("div");

        preview.style.cssText = "position:relative;min-width:100%;min-height:100%;";

        for (const block of blocks) {
            const img = document.createElement("img");

            img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(block.svg);

            img.alt = block.name;
            img.draggable = false;

            img.style.cssText = `
            position:absolute;
            left:${block.x - minX + 20}px;
            top:${block.y - minY + 20}px;
            pointer-events:none;
            user-select:none;
        `;

            preview.appendChild(img);
        }

        preview.style.width =
            Math.max(...blocks.map(block => block.x - minX + block.width + 40)) + "px";

        preview.style.height =
            Math.max(...blocks.map(block => block.y - minY + block.height + 40)) + "px";

        container.replaceChildren(preview);
        const sortedY = blocks.map(block => block.y).sort((a, b) => a - b);

        const medianY = sortedY[Math.floor(sortedY.length / 2)];

        container.scrollTop = Math.max(0, medianY - minY - container.clientHeight / 2);
    }

    getStackSize(id, visited = new Set()) {
        if (id === null || id === undefined || visited.has(id)) {
            return 0;
        }

        if (this.stackSizeCache.has(id)) {
            return this.stackSizeCache.get(id);
        }

        const entry = this.blockMap.get(id);

        if (!entry) return 0;

        visited.add(id);

        const block = entry[1];
        const connections = entry[4] || [];

        const name = Array.isArray(block) ? block[0] : block;

        const proto = this.protoBlockDict[name];

        let size = proto?.size ?? 1;

        if (proto?.style === "clamp") {
            const childId = connections[connections.length - 2];

            size += Math.max(1, this.getStackSize(childId, visited));

            if (name === "ifthenelse") {
                size += Math.max(
                    1,
                    this.getStackSize(connections[connections.length - 3], visited)
                );
            }
        }

        if (connections.length > 1) {
            size += this.getStackSize(connections[connections.length - 1], visited);
        }

        visited.delete(id);

        this.stackSizeCache.set(id, size);

        return size;
    }

    generateArtwork(blockData) {
        const [id, block, x, y, connections] = blockData;

        const name = Array.isArray(block) ? block[0] : block;
        const data = Array.isArray(block) ? block[1] : {};

        const proto = this.protoBlockDict[name];

        if (!proto || typeof proto.generator !== "function") {
            return null;
        }

        let slots = 1;

        if (proto.style === "clamp") {
            const childId = connections[connections.length - 2];

            slots = Math.max(1, this.getStackSize(childId));
        }

        const [artwork, docks, width, height] =
            proto.style === "clamp" ? proto.generator(slots) : proto.generator();

        const label = data?.value ?? proto.staticLabels?.[0] ?? name;
        const palette = proto.palette?.name;

        const svg = artwork
            .replace(/fill_color/g, PALETTEFILLCOLORS[palette])
            .replace(/stroke_color/g, PALETTESTROKECOLORS[palette])
            .replace(/block_text_color/g, platformColor.blockText)
            .replace(/block_label/g, () => safeSVG(String(label)))
            .replace(/arg_label_(\d+)/g, (_, index) =>
                safeSVG(String(proto.staticLabels?.[index] || ""))
            );

        return {
            id,
            name,
            x,
            y,
            connections,
            svg,
            docks,
            width,
            height
        };
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = ProjectPreview;
}
