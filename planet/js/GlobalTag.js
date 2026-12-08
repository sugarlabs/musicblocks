// Copyright (c) 2017 Euan Ong
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/*
   global

   _, toTitleCase
*/
/*
   exported

   GlobalTag
*/
class GlobalTag {
    /* 
     this.tagNames = [
            //.TRANS: On the Planet, we use labels to tag projects.
            _("All Projects"),
            //.TRANS: On the Planet, we use labels to tag projects.
            _("My Projects"),
            //.TRANS: On the Planet, we use labels to tag projects.
            _("Examples"),
            //.TRANS: On the Planet, we use labels to tag projects.
            _("Music"),
            //.TRANS: On the Planet, we use labels to tag projects.
            _("Art"),
            //.TRANS: On the Planet, we use labels to tag projects.
            _("Math"),
            //.TRANS: On the Planet, we use labels to tag projects.
            _("Interactive"),
            //.TRANS: On the Planet, we use labels to tag projects.
            _("Design"),
            //.TRANS: On the Planet, we use labels to tag projects.
            _("Game"),
            //.TRANS: On the Planet, we use labels to tag projects.
            _("media"),
            //.TRANS: On the Planet, we use labels to tag projects.
            _("sensors"),
            //.TRANS: On the Planet, we use labels to tag projects.
            _("Effects"),
            //.TRANS: On the Planet, we use labels to tag projects.
            _("Code Snippet"),
        ];
    */

    constructor(Planet) {
        this.Planet = Planet;
        this.id = null;
        this.name = null;
        this.func = null;
        this.IsDisplayTag = null;
        this.specialTag = null;
        this.tagElement = null;
        this.globalPlanet = Planet.GlobalPlanet;
        this.selected = false;
        this.selectedClass = null;
    }

    render() {
        const tag = document.createElement("div");
        tag.classList.add("chipselect", "cursor");
        tag.setAttribute("tabindex", "0");
        tag.setAttribute("role", "button");
        tag.setAttribute("aria-pressed", String(Boolean(this.selected)));

        if (this.selected) tag.classList.add(this.selectedClass);

        tag.textContent = toTitleCase(_(this.name));

        tag.addEventListener("click", evt => {
            this.onTagClick();
        });
        tag.addEventListener("keydown", evt => {
            if (evt.key === "Enter" || evt.key === " ") {
                evt.preventDefault();
                this.onTagClick();
            }
        });

        const elementTag = `${this.IsDisplayTag ? "primary" : "more"}chips`;
        document.getElementById(elementTag).appendChild(tag);

        this.tagElement = tag;
    }

    onTagClick() {
        if (this.specialTag && !this.selected) this.globalPlanet.selectSpecialTag(this);
        else {
            this.selected ? this.unselect() : this.select();
            this.globalPlanet.refreshTagList();
        }
    }

    select() {
        this.tagElement.classList.add(this.selectedClass);
        this.tagElement.setAttribute("aria-pressed", "true");
        this.selected = true;
    }

    unselect() {
        this.tagElement.classList.remove(this.selectedClass);
        this.tagElement.setAttribute("aria-pressed", "false");
        this.selected = false;
    }

    init(obj) {
        const Planet = this.Planet;

        if (obj.id !== undefined) {
            this.specialTag = false;
            // In the new backend the manifest key IS the lowercase topic string
            // (e.g. "music", "math"). TagName is the display-capitalised version.
            this.id = obj.id;
            const entry = Planet.TagsManifest[this.id];
            this.name = entry
                ? entry.TagName
                : // Graceful fallback: capitalise the raw key
                  this.id.charAt(0).toUpperCase() + this.id.slice(1);
            this.func = null;
            this.IsDisplayTag = entry ? entry.IsDisplayTag === "1" : true;
            this.selectedClass = "selected";
        } else {
            this.specialTag = true;
            this.IsDisplayTag = true;
            this.id = null;
            this.name = obj.name;
            this.func = obj.func;
            this.selectedClass = "selected-special";
        }

        this.render();
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = GlobalTag;
}
