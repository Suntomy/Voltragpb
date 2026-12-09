/*
 GLOBAL PILGRIM CLOUD & ROBOTICS PLATFORM
 Version: 1.0.0
 Owner: Adegan Global Enterprise

 Prototype configuration:
 - Hybrid cloud storage
 - Hybrid hosting
 - Global web network
 - MQTT robot connectivity
 - Private project uploads
 - 10-user prototype capacity
 - Build and deployment workflow
*/

"use strict";

const GP_PLATFORM = {
    name: "Global Pilgrim Cloud & Robotics Platform",
    version: "1.0.0",

    config: {
        mode: "hybrid",
        hosting: "hybrid",
        network: "global-web",
        robotProtocol: "MQTT",
        maxPrototypeUsers: 10,
        defaultVisibility: "private",
        repairMode: "automatic",
        malwareScanning: "planned",
        autoDeploy: false
    },

    endpoints: {
        auth: "/api/auth",
        projects: "/api/projects",
        uploads: "/api/uploads",
        builds: "/api/builds",
        deployments: "/api/deployments",
        robots: "/api/robots",
        downloads: "/api/downloads"
    },

    state: {
        user: null,
        projects: [],
        robots: [],
        currentProject: null,
        authenticated: false
    }
};


// 1. CENTRAL API CONNECTION

async function gpRequest(endpoint, options = {}) {
    const response = await fetch(endpoint, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        },
        credentials: "include"
    });

    if (!response.ok) {
        throw new Error(
            `API error: ${response.status}`
        );
    }

    return response.json();
}


// 2. AUTHENTICATION

async function gpLogin(email, password) {
    const result = await gpRequest(
        GP_PLATFORM.endpoints.auth + "/login",
        {
            method: "POST",
            body: JSON.stringify({
                email,
                password
            })
        }
    );

    GP_PLATFORM.state.user = result.user;
    GP_PLATFORM.state.authenticated = true;

    return result;
}

async function gpLogout() {
    await gpRequest(
        GP_PLATFORM.endpoints.auth + "/logout",
        { method: "POST" }
    );

    GP_PLATFORM.state.user = null;
    GP_PLATFORM.state.authenticated = false;
}


// 3. PROJECT MANAGEMENT

async function gpCreateProject(name, visibility = "private") {
    const result = await gpRequest(
        GP_PLATFORM.endpoints.projects,
        {
            method: "POST",
            body: JSON.stringify({
                name,
                visibility,
                platform: GP_PLATFORM.name
            })
        }
    );

    GP_PLATFORM.state.projects.push(result);
    return result;
}

async function gpLoadProjects() {
    const result = await gpRequest(
        GP_PLATFORM.endpoints.projects
    );

    GP_PLATFORM.state.projects = result.projects || [];
    return GP_PLATFORM.state.projects;
}

async function gpOpenProject(projectId) {
    const result = await gpRequest(
        `${GP_PLATFORM.endpoints.projects}/${encodeURIComponent(projectId)}`
    );

    GP_PLATFORM.state.currentProject = result;
    return result;
}


// 4. PRIVATE FILE UPLOAD

async function gpUploadFile(file, projectId, onProgress) {

    // Request temporary signed upload URL
    const upload = await gpRequest(
        GP_PLATFORM.endpoints.uploads + "/signed-url",
        {
            method: "POST",
            body: JSON.stringify({
                filename: file.name,
                contentType: file.type || "application/octet-stream",
                size: file.size,
                projectId
            })
        }
    );

    // Upload directly to cloud storage
    const response = await fetch(upload.uploadUrl, {
        method: "PUT",
        headers: upload.headers || {
            "Content-Type": file.type || "application/octet-stream"
        },
        body: file
    });

    if (!response.ok) {
        throw new Error("Cloud upload failed");
    }

    // Notify backend
    return gpRequest(
        GP_PLATFORM.endpoints.uploads + "/complete",
        {
            method: "POST",
            body: JSON.stringify({
                uploadId: upload.uploadId,
                projectId
            })
        }
    );
}


// 5. BUILD SYSTEM

async function gpBuildProject(projectId) {
    return gpRequest(
        GP_PLATFORM.endpoints.builds,
        {
            method: "POST",
            body: JSON.stringify({
                projectId,
                runTests: true,
                createArtifacts: true
            })
        }
    );
}

async function gpBuildStatus(buildId) {
    return gpRequest(
        `${GP_PLATFORM.endpoints.builds}/${encodeURIComponent(buildId)}`
    );
}


// 6. ROBOT NETWORK

async function gpLoadRobots() {
    const result = await gpRequest(
        GP_PLATFORM.endpoints.robots
    );

    GP_PLATFORM.state.robots = result.robots || [];
    return GP_PLATFORM.state.robots;
}

async function gpDeployRobot(robotId, artifactId) {
    return gpRequest(
        GP_PLATFORM.endpoints.deployments,
        {
            method: "POST",
            body: JSON.stringify({
                robotId,
                artifactId,
                protocol: "MQTT",
                verifyArtifact: true,
                enableRollback: true
            })
        }
    );
}


// 7. PROJECT ZIP DOWNLOAD

async function gpDownloadProject(projectId) {
    const result = await gpRequest(
        `${GP_PLATFORM.endpoints.downloads}/${encodeURIComponent(projectId)}`
    );

    if (!result.downloadUrl) {
        throw new Error("Download URL unavailable");
    }

    window.location.assign(result.downloadUrl);
}


// 8. AUTOMATIC REPAIR

async function gpRepairCheck() {
    return gpRequest(
        "/api/system/repair/check",
        { method: "POST" }
    );
}


// 9. HTML INTERFACE CONNECTION

function gpConnectHTML() {

    document.querySelectorAll("[data-gp-action]")
        .forEach(element => {

            element.addEventListener("click", async () => {

                const action = element.dataset.gpAction;

                try {
                    element.disabled = true;

                    if (action === "projects") {
                        console.log(await gpLoadProjects());
                    }

                    if (action === "robots") {
                        console.log(await gpLoadRobots());
                    }

                    if (action === "repair") {
                        console.log(await gpRepairCheck());
                    }

                    if (action === "logout") {
                        await gpLogout();
                        location.reload();
                    }

                } catch (error) {
                    console.error(error);
                    alert(error.message);
                } finally {
                    element.disabled = false;
                }
            });
        });
}


// 10. INITIALIZATION

document.addEventListener("DOMContentLoaded", () => {

    gpConnectHTML();

    console.log(
        GP_PLATFORM.name +
        " initialized - version " +
        GP_PLATFORM.version
    );

    console.log("Configuration:", GP_PLATFORM.config);

});

window.GP_PLATFORM = GP_PLATFORM;
window.gpLogin = gpLogin;
window.gpLogout = gpLogout;
window.gpCreateProject = gpCreateProject;
window.gpLoadProjects = gpLoadProjects;
window.gpOpenProject = gpOpenProject;
window.gpUploadFile = gpUploadFile;
window.gpBuildProject = gpBuildProject;
window.gpBuildStatus = gpBuildStatus;
window.gpLoadRobots = gpLoadRobots;
window.gpDeployRobot = gpDeployRobot;
window.gpDownloadProject = gpDownloadProject;
window.gpRepairCheck = gpRepairCheck;
