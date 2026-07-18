(function () {
  function formatDate(dateStr) {
    var d = new Date(dateStr + "T00:00:00");
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
  }

  function showNotFound(message) {
    var header = document.getElementById("post-header");
    var content = document.getElementById("post-content");
    header.innerHTML = "";
    content.innerHTML = "";
    var msg = document.createElement("div");
    msg.className = "error-state";
    msg.textContent = message;
    content.appendChild(msg);
  }

  function renderPost(post) {
    document.title = post.title + " · my-blog";

    var header = document.getElementById("post-header");
    var h1 = document.createElement("h1");
    h1.textContent = post.title;
    var time = document.createElement("time");
    time.textContent = formatDate(post.date);
    header.appendChild(h1);
    header.appendChild(time);

    return fetch("posts/" + post.file, { cache: "no-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error("markdown fetch failed");
        return res.text();
      })
      .then(function (markdown) {
        document.getElementById("post-content").innerHTML = parseMarkdown(markdown);
      });
  }

  var slug = new URLSearchParams(location.search).get("slug");

  if (!slug) {
    showNotFound("잘못된 주소입니다. 홈으로 돌아가 글을 다시 선택해주세요.");
    return;
  }

  fetch("posts/posts.json", { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error("posts.json fetch failed");
      return res.json();
    })
    .then(function (posts) {
      var post = posts.find(function (p) { return p.slug === slug; });
      if (!post) {
        showNotFound("포스트를 찾을 수 없습니다.");
        return;
      }
      return renderPost(post);
    })
    .catch(function () {
      showNotFound("글을 불러올 수 없습니다. 브라우저에서 파일을 직접 열었다면(file://), 로컬 서버로 실행해보세요.");
    });
})();
