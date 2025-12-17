//GLOBAL
const addSwitchBtn = document.getElementById("add-switch-btn");
const addLightBtn = document.getElementById("add-light-btn");
const addAndBtn = document.getElementById("add-and-btn");
const addOrBtn = document.getElementById("add-or-btn");
const addNotBtn = document.getElementById("add-not-btn");
const deleteBtn = document.getElementById("delete-btn");
const componentContainer = document.getElementById("components");
const canvas = document.getElementById("canvas");
const svgLayer = document.getElementById("wires");
let selectedElement = null;



//CANVAS GEOMETRY

function getCenter(element, axis) {
    const rect = element.getBoundingClientRect();
    const canvasRect = canvas.getBoundingClientRect();
    if (axis === "x") {return rect.left - canvasRect.left + (rect.width / 2)};
    if (axis === "y") {return rect.top - canvasRect.top + (rect.height / 2)};
    throw new Error("Axis must be 'x' or 'y'");
}

function makeDraggable(element) {
    let startX = 0, startY = 0;
    let isDragging = false;
    const parent = element.parentElement; // used to keep element inside container

    element.addEventListener('mousedown', mouseDown);

    function mouseDown(e) {
        startX = e.clientX;
        startY = e.clientY;
        isDragging = false;
        document.addEventListener('mousemove', mouseMove);
        document.addEventListener('mouseup', mouseUp);
        e.preventDefault();
    }

    function mouseMove(e) {
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        // threshold to distinguish drag from click
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {isDragging = true;}
        
        // next position before clamping
        let newLeft = element.offsetLeft + dx;
        let newTop = element.offsetTop + dy;

        // max allowed position inside parent
        const maxLeft = parent.clientWidth - element.offsetWidth;
        const maxTop = parent.clientHeight - element.offsetHeight;
        
        // keep element inside parent
        newLeft = Math.max(0, Math.min(newLeft, maxLeft));
        newTop = Math.max(0, Math.min(newTop, maxTop));
        element.style.top = newTop + 'px';
        element.style.left = newLeft + 'px';
        startX = e.clientX;
        startY = e.clientY;

        // update wires for all terminals inside this element
        element.querySelectorAll('.terminal').forEach(t => {if (t.updateWires) {t.updateWires()};});
    }

    function mouseUp() {
        document.removeEventListener('mousemove', mouseMove);
        document.removeEventListener('mouseup', mouseUp);
    }

    // prevent toggle if it was a drag
    element.addEventListener('click', (e) => {
        if (isDragging) {
            e.stopImmediatePropagation();
        }
    }, true);
}

function createWire(x1, y1, x2, y2) {
    const svgns = "http://www.w3.org/2000/svg";
    const wire = document.createElementNS(svgns, "line");
    wire.setAttribute("x1", x1);
    wire.setAttribute("y1", y1);
    wire.setAttribute("x2", x2);
    wire.setAttribute("y2", y2);
    wire.classList.add("wire");
    svgLayer.appendChild(wire);
    return wire
}

function deleteComponent(component) {

    function removeWire(wireEl) {
        wireEl.remove();
        wireEl.to.wire = null;
        updateTerminal(wireEl.to);
        wireEl.from.wires = wireEl.from.wires.filter(el => el !== wireEl);
        updateTerminal(wireEl.from);
        return
    }

    if (component.classList.contains('wire')) {
        removeWire(component);
        return
    }

    const terminals = component.querySelectorAll(".terminal") 
    terminals.forEach(t => {
        if (t.classList.contains("input") && t.wire) removeWire(t.wire);
        if (t.classList.contains("output") && t.wires?.length) t.wires.forEach(w => removeWire(w));        
    });
    component.remove();

   console.log(`${component} deleted`)
}


// POWER

function updateTerminal(terminal) {
    if (!terminal) return;
    if(!terminal.classList.contains('terminal')) {return}

    if(terminal.classList.contains('input')) {
        if (terminal.wire === null) {
            terminal.classList.remove('on');
            if (terminal.onUpdate) terminal.onUpdate(terminal.classList.contains('on'));
            return
        };
        terminal.classList.toggle('on', terminal.wire.classList.contains('on'));
        if (terminal.onUpdate) terminal.onUpdate(terminal.classList.contains('on'));
    }

    if(terminal.classList.contains('output')) {
        if (!terminal.wires) {return};
        terminal.wires.forEach(wire => {
            wire.classList.toggle('on', terminal.classList.contains('on'));
            updateTerminal(wire.to)
        })
    }
}

function toggleTerminal(terminal, state) {
    terminal.classList.toggle('on', state);
    updateTerminal(terminal);
}

function addTerminal(type, container) {
    if (type !== 'input' && type !== 'output') {
        console.error(`Invalid terminal type: ${type}`);
        return null;
    }

    const terminal = document.createElement('div');
    terminal.classList.add('terminal', type);

    // -----------------------------
    // OUTPUT TERMINAL BEHAVIOR
    // -----------------------------
    if (type === 'output') {
        terminal.wires = [];

        terminal.updateWires = function () {
            terminal.wires.forEach(wire => {
                wire.setAttribute("x1", getCenter(terminal, "x"));
                wire.setAttribute("y1", getCenter(terminal, "y"));
            });
        };

        terminal.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation();

            const wire = createWire(
                getCenter(terminal, 'x'),
                getCenter(terminal, 'y'),
                getCenter(terminal, 'x'),
                getCenter(terminal, 'y')
            );

            wire.from = terminal;
            wire.to = null;
            wire.classList.add('selectable')
            wire.classList.toggle('on', terminal.classList.contains('on'));
            terminal.wires.push(wire);

            function abortWire() {
                wire.remove();
                const index = terminal.wires.indexOf(wire);
                if (index !== -1) terminal.wires.splice(index, 1);
            }

            function mouseMove(e) {
                const canvasRect = canvas.getBoundingClientRect();
                wire.setAttribute("x1", getCenter(terminal, "x"));
                wire.setAttribute("y1", getCenter(terminal, "y"));
                wire.setAttribute("x2", e.clientX - canvasRect.left);
                wire.setAttribute("y2", e.clientY - canvasRect.top);
            }

            function mouseUp(e) {
                const target = document.elementsFromPoint(e.clientX, e.clientY)
                    .find(el =>
                        el.classList.contains('terminal') &&
                        el.classList.contains('input')
                    );

                if (target && !target.wire) {
                    wire.to = target;
                    target.wire = wire;
                    target.updateWires();
                    toggleTerminal(target, terminal.classList.contains('on'))
                } else {
                    abortWire();
                }

                document.removeEventListener('mousemove', mouseMove);
                document.removeEventListener('mouseup', mouseUp);
            }

            document.addEventListener('mousemove', mouseMove);
            document.addEventListener('mouseup', mouseUp);
        });
    }

    // -----------------------------
    // INPUT TERMINAL BEHAVIOR
    // -----------------------------
    if (type === 'input') {
        terminal.wire = null;

        terminal.updateWires = function () {
            if (!terminal.wire) return;
            terminal.wire.setAttribute("x2", getCenter(terminal, "x"));
            terminal.wire.setAttribute("y2", getCenter(terminal, "y"));
        };
    }

    container.appendChild(terminal);
    return terminal;
}



// COMPONENT FACTORY

function addSwitch(container) {
    //create switch container
    const switchContainer = document.createElement('div');
    switchContainer.classList.add('switch-container');
    switchContainer.classList.add('selectable');
    
    //create switch
    const switchElement = document.createElement('div');
    switchElement.classList.add('switch', 'off')
    switchContainer.appendChild(switchElement)

    //add terminal
    const terminalElement = addTerminal("output", switchContainer)

    //add thumb
    const thumbElement = document.createElement('div');
    thumbElement.classList.add('thumb')
    switchElement.appendChild(thumbElement)

    //add eventListener for click
    switchElement.addEventListener("click", () => {
            switchElement.classList.toggle('on');
            switchElement.classList.toggle('off');
            toggleTerminal(terminalElement, switchElement.classList.contains('on'))
    });

    //add switch to container and arrray
    container.appendChild(switchContainer);
    makeDraggable(switchContainer);
}

function addLight(container) {
    //create light container
    const lightContainer = document.createElement('div');
    lightContainer.classList.add('light-container');
    lightContainer.classList.add('selectable');

    //add bulb
    const bulbElement = document.createElement('div');
    bulbElement.classList.add('bulb');
    lightContainer.appendChild(bulbElement);

    //add terminal
    const terminalElement = addTerminal('input', lightContainer);
    terminalElement.onUpdate = powered => {
        bulbElement.classList.toggle('on', powered)
    };

    //add switch to container and make draggable
    container.appendChild(lightContainer);
    makeDraggable(lightContainer);
}

function addNotGate(container) {
    //create gate container
    const gateContainer = document.createElement('div');
    gateContainer.classList.add('gate-container');
    gateContainer.classList.add('selectable');

    //add input dock
    const inputDock = document.createElement('div');
    inputDock.classList.add('input-dock');
    gateContainer.appendChild(inputDock);

    //create gate visual
    const notGate = document.createElement('div');
    notGate.classList.add('not-gate');
    gateContainer.appendChild(notGate);  

    //add terminals
    const inputTerminal = addTerminal('input', inputDock);
    inputTerminal.onUpdate = (state) => {
        if (!inputTerminal.wire) {
            outputTerminal.classList.remove('on');
            return
        }
        requestAnimationFrame(() => {
            toggleTerminal(outputTerminal, !state);
        });
    };  

    const outputTerminal = addTerminal('output', gateContainer);

    container.appendChild(gateContainer);
    makeDraggable(gateContainer);
}

function addAndGate(container) {
    //create gate container
    const gateContainer = document.createElement('div');
    gateContainer.classList.add('gate-container');
    gateContainer.classList.add('selectable');

    //add input dock
    const inputDock = document.createElement('div');
    inputDock.classList.add('input-dock');
    gateContainer.appendChild(inputDock);

    //create gate visual
    const andGate = document.createElement('div');
    andGate.classList.add('and-gate');
    gateContainer.appendChild(andGate);

    // array to store input terminals
    const terminals = [];

    // update output based on input terminals
    andGate.updateGate = (state) => {
        if (state === outputTerminal.classList.contains('on')) {return};
        const powered = terminals.every(t => t.classList.contains('on'));
        toggleTerminal(outputTerminal, powered);
    };

    //add terminals
    const inputTerminal1 = addTerminal('input', inputDock);
    inputTerminal1.onUpdate = () => andGate.updateGate(inputTerminal1.classList.contains('on'));
    terminals.push(inputTerminal1);

    const inputTerminal2 = addTerminal('input', inputDock);
    inputTerminal2.onUpdate = () => andGate.updateGate(inputTerminal2.classList.contains('on'));
    terminals.push(inputTerminal2);

    const outputTerminal = addTerminal('output', gateContainer);

    container.appendChild(gateContainer);
    makeDraggable(gateContainer);
}

function addOrGate(container) {
    //create gate container
    const gateContainer = document.createElement('div');
    gateContainer.classList.add('gate-container');
    gateContainer.classList.add('selectable');

    //add input dock
    const inputDock = document.createElement('div');
    inputDock.classList.add('input-dock');
    gateContainer.appendChild(inputDock);

    //create gate visual
    const andGate = document.createElement('div');
    andGate.classList.add('or-gate');
    gateContainer.appendChild(andGate);

    // array to store input terminals
    const terminals = [];

    // update output based on input terminals
    andGate.updateGate = (state) => {
        if (state === outputTerminal.classList.contains('on')) {return};
        const powered = terminals.some(t => t.classList.contains('on'));
        toggleTerminal(outputTerminal, powered);
    };

    //add terminals
    const inputTerminal1 = addTerminal('input', inputDock);
    inputTerminal1.onUpdate = () => andGate.updateGate(inputTerminal1.classList.contains('on'));
    terminals.push(inputTerminal1);

    const inputTerminal2 = addTerminal('input', inputDock);
    inputTerminal2.onUpdate = () => andGate.updateGate(inputTerminal2.classList.contains('on'));
    terminals.push(inputTerminal2);

    const outputTerminal = addTerminal('output', gateContainer);

    container.appendChild(gateContainer);
    makeDraggable(gateContainer);
}


// EVENT LISTENERS

addSwitchBtn.addEventListener("click", () => {
    addSwitch(componentContainer);
})

addLightBtn.addEventListener("click", () => {
    addLight(componentContainer);
})

addAndBtn.addEventListener("click", () => {
    addAndGate(componentContainer);
})


addOrBtn.addEventListener("click", () => {
    addOrGate(componentContainer);
})

addNotBtn.addEventListener("click", () => {
    addNotGate(componentContainer);
})

document.addEventListener("click", (e) => {

    const deleteBtn = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el.id === 'delete-btn');
    if (deleteBtn) {return}

    const element = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el.classList.contains('selectable'));
    if (element) {
        if (selectedElement) {selectedElement.classList.remove('selected')}
        selectedElement = element;
        selectedElement.classList.add('selected')
    } else {
        if (selectedElement) {selectedElement.classList.remove('selected')}
        selectedElement = null;
    }

    console.log(selectedElement);

})

deleteBtn.addEventListener("click", () => {
    deleteComponent(selectedElement);
    selectedElement = null;
})