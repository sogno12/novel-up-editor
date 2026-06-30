import { defineStore } from 'pinia'
import { ref } from 'vue'
import { Octokit } from '@octokit/rest'

export const useGithubStore = defineStore('github', () => {
  const token = ref(localStorage.getItem('github_token') || '')
  
  // ⚙️ 환경 변수로부터 저장소 이름 주입 (기본값: 'novel-up-backup')
  const repoName = ref(import.meta.env.VITE_GITHUB_REPO_NAME || 'novel-up-backup')
  const owner = ref('')
  const isAuthenticated = ref(false)
  
  let octokit = null

  // 깃허브 로그인 시 사용자 정보 조회 및 Octokit 초기화
  async function initOctokit(customToken = null) {
    if (customToken) {
      token.value = customToken
      localStorage.setItem('github_token', customToken)
    }
    
    if (!token.value) {
      isAuthenticated.value = false
      return false
    }

    octokit = new Octokit({ auth: token.value })
    
    try {
      // 로그인된 깃허브 사용자명(owner) 자동 조회
      const { data } = await octokit.users.getAuthenticated()
      owner.value = data.login
      isAuthenticated.value = true
      
      // 저장소 자동 바인딩 및 생성 검증 실행
      await findOrCreateRepository()
      return true
    } catch (e) {
      console.error('깃허브 인증 실패:', e)
      isAuthenticated.value = false
      return false
    }
  }

  // 저장소가 없으면 자동 생성 (Private 비공개 설정 필수)
  async function findOrCreateRepository() {
    if (!octokit) return
    try {
      // 1. 저장소 존재 여부 확인
      await octokit.repos.get({
        owner: owner.value,
        repo: repoName.value
      })
      console.log(`[GitHub] 기존 저장소 연결 성공: ${owner.value}/${repoName.value}`)
    } catch (e) {
      if (e.status === 404) {
        // 2. 없는 경우 비공개 저장소로 자동 생성
        console.log(`[GitHub] 저장소가 없어 새로 생성합니다: ${repoName.value}`)
        await octokit.repos.createForAuthenticatedUser({
          name: repoName.value,
          private: true, // 🔒 완벽한 비공개 보장
          description: 'Novel Up 소설 백업 저장소'
        })
      } else {
        throw e
      }
    }
  }

  // 깃허브에 파일 업로드 (Commit & Push)
  async function commitFile(path, content, message = '원고 업데이트', sha = null) {
    if (!octokit) await initOctokit()
    
    let currentSha = sha
    if (!currentSha) {
      try {
        const { data } = await octokit.repos.getContent({
          owner: owner.value,
          repo: repoName.value,
          path: path
        })
        currentSha = data.sha
      } catch (e) {
        // 404 에러일 경우 신규 생성이므로 sha 없이 진행
      }
    }

    const res = await octokit.repos.createOrUpdateFileContents({
      owner: owner.value,
      repo: repoName.value,
      path: path,
      message: message,
      content: btoa(unescape(encodeURIComponent(content))), // 한글 깨짐 방지 Base64 변환
      sha: currentSha
    })
    
    return res.data.content.sha
  }

  // 파일의 커밋 히스토리(버전 로그) 가져오기
  async function getFileHistory(path) {
    if (!octokit) await initOctokit()
    try {
      const { data } = await octokit.repos.listCommits({
        owner: owner.value,
        repo: repoName.value,
        path: path
      })
      return data.map(c => ({
        sha: c.sha,
        message: c.commit.message,
        date: c.commit.author.date,
        author: c.commit.author.name
      }))
    } catch (e) {
      console.error('커밋 로그 로드 실패:', e)
      return []
    }
  }

  // 특정 커밋 시점의 파일 본문 가져오기 (원고 복구용)
  async function getFileContentAtCommit(path, refSha) {
    if (!octokit) await initOctokit()
    const { data } = await octokit.repos.getContent({
      owner: owner.value,
      repo: repoName.value,
      path: path,
      ref: refSha
    })
    return decodeURIComponent(escape(atob(data.content)))
  }

  function logout() {
    token.value = ''
    owner.value = ''
    isAuthenticated.value = false
    localStorage.removeItem('github_token')
    octokit = null
  }

  return {
    token, repoName, owner, isAuthenticated,
    initOctokit, commitFile, getFileHistory, getFileContentAtCommit, logout
  }
})
