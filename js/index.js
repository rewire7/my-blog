(function () {
  function formatDate(dateStr) {
    var d = new Date(dateStr + "T00:00:00");
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
  }

  function renderPosts(posts) {
    var list = document.getElementById("post-list");
    list.innerHTML = "";

    if (!posts.length) {
      var empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "아직 작성된 글이 없습니다.";
      list.appendChild(empty);
      return;
    }

    posts
      .slice()
      .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; })
      .forEach(function (post) {
        var card = document.createElement("article");
        card.className = "post-card";

        var heading = document.createElement("h2");
        var link = document.createElement("a");
        link.href = "post.html?slug=" + encodeURIComponent(post.slug);
        link.textContent = post.title || post.slug;
        heading.appendChild(link);

        var time = document.createElement("time");
        time.textContent = formatDate(post.date);

        card.appendChild(heading);
        card.appendChild(time);

        if (post.description) {
          var desc = document.createElement("p");
          desc.textContent = post.description;
          card.appendChild(desc);
        }

        list.appendChild(card);
      });
  }

  function showError() {
    var list = document.getElementById("post-list");
    list.innerHTML = "";
    var msg = document.createElement("div");
    msg.className = "error-state";
    msg.textContent =
      "글 목록을 불러올 수 없습니다. 브라우저에서 파일을 직접 열었다면(file://), 로컬 서버로 실행해보세요. 예: VS Code Live Server 또는 `python -m http.server`.";
    list.appendChild(msg);
  }

  fetch("posts/posts.json", { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error("posts.json fetch failed");
      return res.json();
    })
    .then(renderPosts)
    .catch(showError);
})();
